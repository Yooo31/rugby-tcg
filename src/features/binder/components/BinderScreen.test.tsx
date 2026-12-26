import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { createInMemoryRepositories, type Repositories } from "@/data";
import { BOOSTER_REFILL_MS, BOOSTER_SIZE } from "@/domain";
import { GameProvider } from "@/features/game";
import { createSeededRng } from "@/lib/rng";
import { BinderScreen } from "./BinderScreen";

/** Repère d'un joueur qui n'a encore rien vu (posé à l'entrée dans le jeu). */
const SEEN_KEY = "rugby-tcg:binder-seen:testeur";

const START = new Date("2026-12-01T09:00:00Z").getTime();

async function playerAfter(
  openings: number,
  rng: () => number = createSeededRng(3),
) {
  let now = START;
  const repositories = createInMemoryRepositories(rng, {
    now: () => new Date(now),
  });
  await repositories.player.setUsername("Testeur");
  for (let index = 0; index < openings; index += 1) {
    await repositories.player.openBooster();
    now += BOOSTER_REFILL_MS;
  }
  return repositories;
}

function renderBinder(repositories: Repositories) {
  return render(
    <StrictMode>
      <GameProvider repositories={repositories}>
        <BinderScreen />
      </GameProvider>
    </StrictMode>,
  );
}

const cards = () => screen.findAllByRole("button", { name: /, carte / });

/** La visite se termine juste après la sortie de l'écran. */
const endOfVisit = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 5)));

afterEach(async () => {
  cleanup();
  await endOfVisit();
  window.localStorage.clear();
});

describe("BinderScreen", () => {
  it("s'ouvre sur les dernières cartes, neuf par page, avec un retour à Mon club", async () => {
    renderBinder(await playerAfter(3));
    expect(await cards()).toHaveLength(9);
    expect(
      screen.getByRole("heading", { name: /^Dernières cartes/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Page 1 sur 2")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Retour à Mon club" }),
    ).toHaveAttribute("href", "/club");
  });

  it("signale les cartes jamais vues, puis plus à la visite suivante", async () => {
    window.localStorage.setItem(SEEN_KEY, "");
    const repositories = await playerAfter(1);
    const visit = renderBinder(repositories);
    await cards();
    expect(
      screen.getAllByRole("button", { name: /, nouvelle carte/ }),
    ).toHaveLength(BOOSTER_SIZE);

    visit.unmount();
    await endOfVisit();
    renderBinder(repositories);
    await cards();
    expect(
      screen.queryByRole("button", { name: /, nouvelle carte/ }),
    ).not.toBeInTheDocument();
  });

  it("montre les exemplaires et la carte spéciale en tête", async () => {
    // Aléa nul : toujours les mêmes clubs, et la carte spéciale.
    renderBinder(await playerAfter(2, () => 0));
    expect(
      await screen.findAllByRole("button", { name: /, 2 exemplaires/ }),
    ).toHaveLength(BOOSTER_SIZE);
    const [first] = within(
      screen.getByRole("list", { name: "Page 1" }),
    ).getAllByRole("listitem");
    expect(
      within(first!).getByRole("article", {
        name: "Équipe de France, carte spéciale",
      }),
    ).toBeInTheDocument();
    expect(first).toHaveTextContent("2 exemplaires");
  });

  it("ouvre la fiche de la carte touchée", async () => {
    renderBinder(await playerAfter(1));
    await userEvent.click((await cards())[0]!);
    expect(
      within(screen.getByRole("dialog", { name: /^Carte / })).getByRole(
        "button",
        { name: /casier/ },
      ),
    ).toBeInTheDocument();
  });

  it("invite à ouvrir un booster quand il est vide", async () => {
    renderBinder(await playerAfter(0));
    expect(
      await screen.findByRole("link", { name: "Ouvrir un booster" }),
    ).toHaveAttribute("href", "/");
  });

  it("mène aux albums, rangés par divisions, régions et départements", async () => {
    renderBinder(await playerAfter(1));
    await userEvent.click(
      await screen.findByRole("button", { name: /^Dernières cartes/ }),
    );
    const sheet = within(
      screen.getByRole("dialog", { name: "Changer d'album" }),
    );
    expect(sheet.getByRole("link", { name: /^Top 14/ })).toHaveAttribute(
      "href",
      "/classeur/division-top14",
    );
    await userEvent.click(sheet.getByRole("button", { name: "Régions" }));
    expect(sheet.getByRole("link", { name: /^Bretagne/ })).toHaveAttribute(
      "href",
      "/classeur/region-bre",
    );
    await userEvent.click(sheet.getByRole("button", { name: "Départements" }));
    expect(sheet.getByRole("link", { name: /^Finistère/ })).toHaveAttribute(
      "href",
      "/classeur/departement-29",
    );
  });
});
