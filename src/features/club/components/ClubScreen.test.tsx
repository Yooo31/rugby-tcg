import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "@/components/ui/toast";
import { createInMemoryRepositories, type Repositories } from "@/data";
import type { PlayerSnapshot, Season } from "@/domain";
import { gameErrorMessage, GameProvider } from "@/features/game";
import { createSeededRng } from "@/lib/rng";
import { ClubScreen } from "./ClubScreen";

const DAY_MS = 24 * 60 * 60 * 1000;
const season: Season = {
  id: "s1",
  title: "Saison d'hiver",
  startsAt: Date.now() - DAY_MS,
  endsAt: Date.now() + DAY_MS,
};

function repositoriesOf(current: Season | null = season) {
  return createInMemoryRepositories(createSeededRng(3), { season: current });
}

async function renderClub(
  repositories: Repositories,
  change: Partial<PlayerSnapshot> = {},
) {
  await repositories.player.setUsername("Testeur");
  const snapshot = { ...(await repositories.player.get()), ...change };
  vi.spyOn(repositories.player, "get").mockResolvedValue(snapshot);
  render(
    <GameProvider repositories={repositories}>
      <ToastProvider describeError={gameErrorMessage}>
        <ClubScreen />
      </ToastProvider>
    </GameProvider>,
  );
  await screen.findByRole("heading", { name: "Testeur" });
}

const owned = (clubId: string, rarity: "common" | "epic", count = 1) => ({
  clubId,
  rarity,
  count,
  firstObtainedAt: "2026-12-01T10:00:00.000Z",
});

afterEach(() => window.localStorage.clear());

describe("ClubScreen", () => {
  it("expose la meilleure carte, puis celle que le joueur accroche", async () => {
    await renderClub(repositoriesOf(), {
      collection: [
        owned("stade-toulousain", "common"),
        owned("section-paloise", "epic"),
      ],
    });
    const locker = screen.getByRole("button", { name: /^Carte à la une/ });
    expect(within(locker).getByRole("article")).toHaveAttribute(
      "data-rarity",
      "epic",
    );
    await userEvent.click(locker);
    expect(
      within(screen.getByRole("dialog", { name: /^Carte / })).getByRole(
        "button",
        { name: "Dans votre casier" },
      ),
    ).toBeInTheDocument();
  });

  it("invite à ouvrir un booster tant que le casier est vide", async () => {
    await renderClub(repositoriesOf());
    expect(
      screen.getByRole("link", { name: "Ouvrir un booster" }),
    ).toHaveAttribute("href", "/");
    expect(
      await screen.findByRole("link", {
        name: "Classement : pas encore classé",
      }),
    ).toBeInTheDocument();
  });

  it("montre la saison, le rang et mène au compte et au classeur", async () => {
    const repositories = repositoriesOf();
    await repositories.player.setUsername("Testeur");
    await repositories.player.openBooster();
    await renderClub(repositories);
    expect(
      screen.getByRole("link", { name: "Saison · palier 0 sur 30" }),
    ).toHaveAttribute("href", "/saison");
    expect(
      await screen.findByRole("link", { name: "Classement : 1er en France" }),
    ).toHaveAttribute("href", "/classement");
    expect(screen.getByRole("link", { name: "Mon compte" })).toHaveAttribute(
      "href",
      "/compte",
    );
    expect(screen.getByRole("link", { name: /^Mon classeur/ })).toHaveAttribute(
      "href",
      "/classeur",
    );
  });

  it("reste debout hors saison et sans classement", async () => {
    const repositories = repositoriesOf(null);
    vi.spyOn(repositories.leaderboard, "get").mockRejectedValue(new Error());
    await renderClub(repositories);
    expect(
      screen.getByRole("link", { name: "Hors saison" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: "Classement : indisponible" }),
    ).toBeInTheDocument();
  });

  it("ouvre le recyclage depuis la caisse de doublons", async () => {
    await renderClub(repositoriesOf(), {
      collection: [owned("stade-toulousain", "common", 22)],
    });
    await userEvent.click(
      screen.getByRole("button", { name: "21 doublons, les recycler" }),
    );
    expect(
      within(
        screen.getByRole("dialog", { name: "Recycler vos doublons" }),
      ).getByRole("button", { name: "Recycler 20 doublons" }),
    ).toBeEnabled();
  });

  it("annonce les cartes que le joueur n'a pas encore vues", async () => {
    window.localStorage.setItem("rugby-tcg:binder-seen:testeur", "");
    await renderClub(repositoriesOf(), {
      collection: [owned("stade-toulousain", "common")],
    });
    expect(
      screen.getByRole("link", { name: "Mon classeur 1 nouvelle carte" }),
    ).toBeInTheDocument();
  });
});
