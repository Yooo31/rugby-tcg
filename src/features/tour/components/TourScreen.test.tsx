import {
  render,
  screen,
  waitFor,
  waitForElementToBeRemoved,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInMemoryRepositories } from "@/data";
import { clubRegion, regionName, type Club } from "@/domain";
import { BoosterOpeningProvider } from "@/features/boosters";
import { GameProvider } from "@/features/game";
import { createSeededRng } from "@/lib/rng";
import { TourScreen } from "./TourScreen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/tour",
  useRouter: () => ({ push: vi.fn() }),
}));

/** Monte Le Tour ; le joueur possède les clubs d'un booster si `boosters` vaut 1. */
async function renderTour({ boosters = 0 } = {}) {
  const repositories = createInMemoryRepositories(createSeededRng(7));
  await repositories.player.setUsername("Testeur");
  const owned = new Set<string>();
  for (let opened = 0; opened < boosters; opened += 1) {
    const { cards } = await repositories.player.openBooster();
    for (const { clubId } of cards) owned.add(clubId);
  }
  const clubs = await repositories.clubs.list();
  render(
    <GameProvider repositories={repositories}>
      <BoosterOpeningProvider>
        <TourScreen />
      </BoosterOpeningProvider>
    </GameProvider>,
  );
  await screen.findByRole("group", { name: "Carte de France" });
  return { clubs, owned: clubs.filter(({ id }) => owned.has(id)) };
}

const region = (name: string | RegExp) => screen.getByRole("button", { name });
const inRegion = (clubs: readonly Club[], club: Club) =>
  clubs.filter((other) => clubRegion(other) === clubRegion(club));

const sheet = (name: string) => screen.findByRole("region", { name });

beforeAll(() => {
  // jsdom ne mesure rien : le cadrage se teste dans `framing.test.ts`.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterAll(() => vi.unstubAllGlobals());

describe("TourScreen", () => {
  it("nomme chaque région avec son avancement, et ouvre les récompenses", async () => {
    await renderTour();
    const map = screen.getByRole("group", { name: "Carte de France" });
    expect(within(map).getAllByRole("button")).toHaveLength(13);
    expect(region("Bretagne, 0 club sur 9")).toBeInTheDocument();
    expect(within(map).getByText("0/9")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Récompenses/ }));
    expect(
      screen.getByRole("dialog", { name: "Récompenses" }),
    ).toBeInTheDocument();
  });

  it("propose un objectif, qui s'ouvre sur ses clubs manquants", async () => {
    await renderTour();
    await userEvent.click(
      screen.getByRole("button", { name: /^Normandie : encore 6 clubs/ }),
    );
    const normandie = await sheet("Normandie");
    expect(
      within(normandie).getAllByRole("button", { name: /, carte manquante/ }),
    ).toHaveLength(6);
    // La fiche prend la place de l'objectif.
    expect(
      screen.queryByRole("button", { name: /Votre prochain objectif/ }),
    ).not.toBeInTheDocument();
  });

  it("ouvre une région au clavier, filtre par département et mène à son album", async () => {
    await renderTour();
    const user = userEvent.setup();
    region(/^Bretagne/).focus();
    await user.keyboard("{Enter}");
    const bretagne = await sheet("Bretagne");
    await waitFor(() =>
      expect(
        within(bretagne).getByRole("button", { name: "Retour à la France" }),
      ).toHaveFocus(),
    );
    expect(within(bretagne).getByText("0 sur 9, encore 9")).toBeInTheDocument();
    expect(
      within(bretagne).getByRole("link", { name: "Classeur" }),
    ).toHaveAttribute("href", "/classeur/region-bre");

    await user.click(within(bretagne).getByRole("button", { name: /^Finist/ }));
    const finistere = await sheet("Finistère");
    expect(
      within(finistere).getByRole("button", { name: /^Finistère/ }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(finistere).getByRole("link", { name: "Classeur" }),
    ).toHaveAttribute("href", "/classeur/departement-29");
    expect(
      within(finistere).getAllByRole("button", { name: /, carte manquante/ }),
    ).toHaveLength(3);
  });

  it("dit où se trouve un club manquant", async () => {
    await renderTour();
    await userEvent.click(region(/^Bretagne/));
    await userEvent.click(
      within(await sheet("Bretagne")).getByRole("button", {
        name: "RC Concarneau, carte manquante",
      }),
    );
    const place = screen.getByRole("dialog", { name: "RC Concarneau" });
    expect(place).toHaveTextContent("Concarneau, Finistère (29)");
    expect(place).toHaveTextContent("Bretagne · Fédérale 3");
  });

  it("montre les cartes possédées, leur fiche, puis les manquantes", async () => {
    const { clubs, owned } = await renderTour({ boosters: 1 });
    const club = owned[0]!;
    const name = regionName(clubRegion(club));
    const mine = inRegion(owned, club).length;
    const total = inRegion(clubs, club).length;

    await userEvent.click(region(new RegExp(`^${name}, ${mine} clubs? sur`)));
    const view = await sheet(name);
    const card = within(view).getByRole("button", {
      name: new RegExp(`^${club.name}, .*carte (?!manquante)`),
    });
    await userEvent.click(card);
    expect(
      screen.getByRole("dialog", { name: `Carte ${club.name}` }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Fermer" }));

    await userEvent.click(
      within(view).getByRole("button", { name: "Manquants" }),
    );
    expect(
      within(view).getAllByRole("button", { name: /, carte manquante/ }),
    ).toHaveLength(total - mine);
    expect(
      within(view).getByRole("button", { name: "Mes cartes" }),
    ).toBeInTheDocument();
  });

  it("revient à la France avec Échap, sans quitter la région sous une fenêtre", async () => {
    await renderTour();
    const user = userEvent.setup();
    await user.click(region(/^Bretagne/));
    const bretagne = await sheet("Bretagne");
    await user.click(
      within(bretagne).getAllByRole("button", { name: /manquante/ })[0]!,
    );
    await user.keyboard("{Escape}");
    expect(bretagne).toBeInTheDocument();
    // jsdom ne ferme pas une fenêtre avec Échap : la croix s'en charge ici.
    await user.click(screen.getByRole("button", { name: "Fermer" }));

    await user.keyboard("{Escape}");
    await waitForElementToBeRemoved(bretagne);
    expect(region(/^Bretagne/)).toHaveFocus();
  });
});
