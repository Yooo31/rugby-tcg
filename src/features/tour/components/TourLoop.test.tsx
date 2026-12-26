import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "@/components/ui/toast";
import { createInMemoryRepositories } from "@/data";
import {
  clubRegion,
  RewardNotClaimableError,
  type Club,
  type PlayerSnapshot,
  type PulledCard,
} from "@/domain";
import { BoosterOpeningProvider } from "@/features/boosters";
import { gameErrorMessage, GameProvider } from "@/features/game";
import { createSeededRng } from "@/lib/rng";
import { TourScreen } from "./TourScreen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/tour",
  useRouter: () => ({ push: vi.fn() }),
}));

/** La boucle d'ouverture se joue en entier : plusieurs secondes sans 3D. */
const LOOP_TIMEOUT_MS = 15_000;

const holding = ({ id }: Club) => ({
  clubId: id,
  rarity: "common" as const,
  count: 1,
  firstObtainedAt: "2026-01-01T00:00:00.000Z",
});
const pull = ({ id }: Club, isNewClub: boolean): PulledCard => ({
  clubId: id,
  rarity: "common",
  isNewClub,
  isNewCard: isNewClub,
});

interface Setup {
  readonly ingots?: number;
  /** Clubs possédés à l'arrivée. */
  readonly owns?: (club: Club) => boolean;
  /** Clubs du booster local ; les nouveaux se déduisent de `owns`. */
  readonly draws?: (clubs: readonly Club[]) => Club[];
  /** Albums terminés dont la récompense est déjà prise. */
  readonly claimed?: readonly string[];
  readonly isClaimRefused?: () => boolean;
}

const inBrittany = (club: Club) => clubRegion(club) === "bre";

/** Le Tour d'un joueur dont l'état tient dans le test. */
async function renderTour({
  ingots = 400,
  owns = () => false,
  draws = (clubs) => clubs.filter(inBrittany).slice(0, 5),
  claimed = [],
  isClaimRefused = () => false,
}: Setup = {}) {
  const repositories = createInMemoryRepositories(createSeededRng(7));
  const clubs = await repositories.clubs.list();
  await repositories.player.setUsername("Testeur");
  let player: PlayerSnapshot = {
    ...(await repositories.player.get()),
    ingots,
    collection: clubs.filter(owns).map(holding),
    claimedAlbumIds: [...claimed],
  };
  const openLocalBooster = vi.fn(async () => {
    const drawn = draws(clubs);
    const cards = drawn.map((club) => pull(club, !owns(club)));
    player = {
      ...player,
      ingots: player.ingots - 150,
      collection: [
        ...player.collection,
        ...drawn.filter((club) => !owns(club)).map(holding),
      ],
    };
    return { cards, special: null, player };
  });
  const claimAlbumReward = vi.fn(async (albumId: string) => {
    if (isClaimRefused()) throw new RewardNotClaimableError();
    player = {
      ...player,
      claimedAlbumIds: [...player.claimedAlbumIds, albumId],
    };
    return player;
  });
  render(
    <GameProvider
      repositories={{
        ...repositories,
        player: {
          ...repositories.player,
          get: async () => player,
          openLocalBooster,
          claimAlbumReward,
        },
      }}
    >
      <ToastProvider describeError={gameErrorMessage}>
        <BoosterOpeningProvider>
          <TourScreen />
        </BoosterOpeningProvider>
      </ToastProvider>
    </GameProvider>,
  );
  await screen.findByRole("group", { name: "Carte de France" });
  return { clubs, openLocalBooster, claimAlbumReward };
}

const region = (name: RegExp) => screen.getByRole("button", { name });
const visit = async (name: string) => {
  await userEvent.click(region(new RegExp(`^${name}, `)));
  return screen.findByRole("region", { name });
};

/** De la fiche ouverte jusqu'aux cartes rangées. */
async function openAndStore(sheet: HTMLElement) {
  const user = userEvent.setup();
  await user.click(
    within(sheet).getByRole("button", { name: /^Booster d'ici/ }),
  );
  await user.click(
    await screen.findByRole(
      "button",
      { name: "Tout révéler" },
      { timeout: 5000 },
    ),
  );
  const store = await screen.findByRole("button", {
    name: "Ranger dans leur région",
  });
  await waitFor(() => expect(store.closest("[inert]")).toBeNull());
  await user.click(store);
}

/** Le seul club breton qui manque au joueur. */
const lastBreton = (clubs: readonly Club[]) => clubs.findLast(inBrittany)!;
/** Bretagne presque finie : le booster apporte le dernier club. */
async function renderAlmostBrittany(setup: Setup = {}) {
  const { clubs } = createInMemoryRepositories(createSeededRng(7));
  const last = lastBreton(await clubs.list());
  return renderTour({
    owns: (club) => inBrittany(club) && club.id !== last.id,
    draws: (all) => [...all.filter(inBrittany).slice(0, 4), last],
    ...setup,
  });
}

const findFeast = (name: string) =>
  screen.findByRole("dialog", { name: `${name} au complet` });

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterAll(() => vi.unstubAllGlobals());

describe("Booster d'ici", () => {
  it("ouvre un booster de la région, ou du département choisi, à son prix", async () => {
    const { openLocalBooster } = await renderTour();
    const occitanie = await visit("Occitanie");
    expect(
      within(occitanie).getByRole("button", {
        name: /^Booster d'ici 150 ?lingots$/,
      }),
    ).toBeInTheDocument();
    await userEvent.click(
      within(occitanie).getByRole("button", { name: /^Haute-Garonne/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", {
        name: /^Booster d'ici 200 ?lingots$/,
      }),
    );
    expect(openLocalBooster).toHaveBeenCalledExactlyOnceWith({
      kind: "department",
      id: "31",
    });
  });

  it("explique pourquoi un petit territoire n'a pas de booster", async () => {
    await renderTour();
    const bretagne = await visit("Bretagne");
    await userEvent.click(
      within(bretagne).getByRole("button", { name: /^Finistère/ }),
    );
    const finistere = await screen.findByRole("region", { name: "Finistère" });
    expect(
      within(finistere).queryByRole("button", { name: /Booster d'ici/ }),
    ).not.toBeInTheDocument();
    expect(finistere).toHaveTextContent(
      "Moins de 5 clubs : pas de booster ici.",
    );
  });

  it("sans assez de lingots, dit combien il manque et où en gagner", async () => {
    const { openLocalBooster } = await renderTour({ ingots: 110 });
    const bretagne = await visit("Bretagne");
    const button = within(bretagne).getByRole("button", {
      name: /^Booster d'ici/,
    });
    expect(button).toBeEnabled();
    await userEvent.click(button);
    const shortage = screen.getByRole("dialog", {
      name: "Il manque 40 lingots",
    });
    expect(openLocalBooster).not.toHaveBeenCalled();
    expect(
      within(shortage).getByRole("link", { name: "Voir la boutique" }),
    ).toHaveAttribute("href", "/boutique");
    // Le joueur a sa série du jour à prendre : c'est proposé d'abord.
    await userEvent.click(
      within(shortage).getByRole("button", {
        name: /^Prendre mes récompenses/,
      }),
    );
    expect(
      screen.getByRole("dialog", { name: "Récompenses" }),
    ).toBeInTheDocument();
    // La région attend dessous.
    expect(bretagne).toBeInTheDocument();
  });
});

describe("rangement et fête", () => {
  it(
    "range les cartes, puis fête la région : la récompense se prend d'un geste",
    async () => {
      const { claimAlbumReward } = await renderAlmostBrittany();
      const bretagne = await visit("Bretagne");
      await openAndStore(bretagne);

      const feast = await findFeast("Bretagne");
      await waitFor(() =>
        expect(
          screen.queryByRole("region", { name: "Bretagne" }),
        ).not.toBeInTheDocument(),
      );
      await userEvent.click(
        within(feast).getByRole("button", { name: /^Prendre 45 ?lingots$/ }),
      );
      expect(claimAlbumReward).toHaveBeenCalledExactlyOnceWith("region-bre");
      await waitFor(() => expect(feast).not.toBeInTheDocument());
      expect(
        (await screen.findAllByText("+45 lingots")).length,
      ).toBeGreaterThan(0);
      expect(region(/^Bretagne, au complet, 9 clubs sur 9/)).toHaveFocus();
    },
    LOOP_TIMEOUT_MS,
  );

  it(
    "se ferme sans prendre : la récompense reste dans Récompenses",
    async () => {
      const { claimAlbumReward } = await renderAlmostBrittany();
      await openAndStore(await visit("Bretagne"));
      const feast = await findFeast("Bretagne");
      await userEvent.click(
        within(feast).getByRole("button", { name: "Plus tard" }),
      );
      await waitFor(() => expect(feast).not.toBeInTheDocument());
      expect(claimAlbumReward).not.toHaveBeenCalled();
      await userEvent.click(region(/^Récompenses/));
      expect(
        screen.getByRole("dialog", { name: "Récompenses" }),
      ).toHaveTextContent("Bretagne");
    },
    LOOP_TIMEOUT_MS,
  );

  it(
    "enchaîne région, division et France, et explique un refus",
    async () => {
      let isRefused = true;
      const { clubs } = createInMemoryRepositories(createSeededRng(7));
      const last = lastBreton(await clubs.list());
      await renderTour({
        owns: (club) => club.id !== last.id,
        draws: (all) => [...all.filter(inBrittany).slice(0, 4), last],
        isClaimRefused: () => isRefused,
      });
      await openAndStore(await visit("Bretagne"));

      const first = await findFeast("Bretagne");
      await userEvent.click(
        within(first).getByRole("button", { name: /^Prendre/ }),
      );
      expect(await within(first).findByRole("alert")).toHaveTextContent(
        gameErrorMessage(new RewardNotClaimableError()),
      );
      isRefused = false;
      await userEvent.click(
        within(first).getByRole("button", { name: "Réessayer" }),
      );
      // Les autres régions, terminées avant, ne se fêtent pas.
      const second = await screen.findByRole("dialog", {
        name: /^Fédérale . au complet$/,
      });
      await userEvent.click(
        within(second).getByRole("button", { name: "Plus tard" }),
      );
      const third = await findFeast("Tous les clubs de France");
      await userEvent.click(
        within(third).getByRole("button", { name: "Plus tard" }),
      );
      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
    },
    LOOP_TIMEOUT_MS,
  );

  it("ne fête pas un album terminé avant d'arriver", async () => {
    await renderTour({ owns: inBrittany });
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("vol des cartes", () => {
  /** Vols en cours : le test décide quand chaque carte se pose. */
  let flights: { land: () => void; cancel: () => void }[];
  beforeEach(() => {
    flights = [];
    Element.prototype.animate = function animate(this: Element) {
      let land = () => {};
      let cancel = () => {};
      const finished = new Promise<Animation>((resolve, reject) => {
        land = () => resolve({} as Animation);
        cancel = () => reject(new DOMException("annulé", "AbortError"));
      });
      // Les animations de Motion passent aussi par ici, sans écouter l'annulation.
      finished.catch(() => {});
      if (this.closest("[data-flight]")) flights.push({ land, cancel });
      return { finished, cancel } as unknown as Animation;
    };
  });
  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, "animate");
  });

  it(
    "monte le compteur quand la carte arrive, et fête après la dernière",
    async () => {
      await renderAlmostBrittany();
      await openAndStore(await visit("Bretagne"));
      await waitFor(() => expect(flights).toHaveLength(5));
      // Le club nouveau est le dernier à partir.
      act(() => flights.slice(0, 4).forEach(({ land }) => land()));
      expect(region(/^Bretagne, 8 clubs sur 9/)).toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      act(() => flights[4]!.land());
      await findFeast("Bretagne");
    },
    LOOP_TIMEOUT_MS,
  );

  it(
    "laisse le joueur ouvrir une région ou un panneau : la fête attend",
    async () => {
      await renderAlmostBrittany();
      await openAndStore(await visit("Bretagne"));
      await waitFor(() => expect(flights).toHaveLength(5));
      const normandie = await visit("Normandie");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      // `false` : l'appui est consommé, il ne fermera pas la fête qui s'ouvre.
      expect(fireEvent.keyDown(normandie, { key: "Escape" })).toBe(false);
      await findFeast("Bretagne");
    },
    LOOP_TIMEOUT_MS,
  );
});
