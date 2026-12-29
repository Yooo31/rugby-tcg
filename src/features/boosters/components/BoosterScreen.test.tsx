import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "@/components/ui/toast";
import { createInMemoryRepositories } from "@/data";
import { BOOSTER_SIZE, MAX_FREE_BOOSTERS, type PlayerSnapshot } from "@/domain";
import { gameErrorMessage, GameProvider } from "@/features/game";
import { createSeededRng } from "@/lib/rng";
import { BoosterOpeningProvider } from "./BoosterOpening";
import { BoosterScreen } from "./BoosterScreen";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => router,
}));

const HOUR_MS = 60 * 60 * 1000;

interface Setup {
  /** Boosters gratuits déjà ouverts avant d'arriver. */
  readonly alreadyOpened?: number;
  /** Ce qui change dans l'état du joueur lu à l'arrivée. */
  readonly arrival?: (snapshot: PlayerSnapshot) => Partial<PlayerSnapshot>;
}

async function renderScreen({ alreadyOpened = 0, arrival }: Setup = {}) {
  const repositories = createInMemoryRepositories(createSeededRng(5));
  const { player } = repositories;
  await player.setUsername("Testeur");
  for (let opening = 0; opening < alreadyOpened; opening += 1)
    await player.openBooster();
  const snapshot = await player.get();
  const openLocalBooster = vi.fn(player.openBooster);
  const openVipBooster = vi.fn(player.openBooster);
  const openBooster = vi.fn(player.openBooster);
  render(
    <GameProvider
      repositories={{
        ...repositories,
        player: {
          ...player,
          get: async () => ({ ...snapshot, ...arrival?.(snapshot) }),
          openBooster,
          openLocalBooster,
          openVipBooster,
        },
      }}
    >
      <ToastProvider describeError={gameErrorMessage}>
        <BoosterOpeningProvider>
          <BoosterScreen />
        </BoosterOpeningProvider>
      </ToastProvider>
    </GameProvider>,
  );
  // Les sachets sont là dès le chargement : on attend le reste de l'écran.
  await waitFor(() => expect(screen.queryByLabelText("Chargement")).toBeNull());
  const shelf = screen.getByRole("group", { name: "Choix du booster" });
  return { player, shelf, openBooster, openLocalBooster, openVipBooster };
}

/** Plus rien à prendre : ni série, ni mission. */
const nothingToClaim = (snapshot: PlayerSnapshot) => ({
  streak: { ...snapshot.streak, status: "claimed" as const },
  missions: [],
  welcomeMissions: [],
});
const pick = (name: string) => screen.getByRole("button", { name });
const findReveal = () =>
  screen.findByRole("button", { name: "Tout révéler" }, { timeout: 3000 });

describe("BoosterScreen", () => {
  it("montre les sachets avant l'état du joueur, le bouton ensuite", async () => {
    const repositories = createInMemoryRepositories(createSeededRng(5));
    await repositories.player.setUsername("Testeur");
    const snapshot = await repositories.player.get();
    let arrive: (value: PlayerSnapshot) => void = () => {};
    const pending = new Promise<PlayerSnapshot>((resolve) => {
      arrive = resolve;
    });
    render(
      <GameProvider
        repositories={{
          ...repositories,
          player: { ...repositories.player, get: () => pending },
        }}
      >
        <ToastProvider describeError={gameErrorMessage}>
          <BoosterOpeningProvider>
            <BoosterScreen />
          </BoosterOpeningProvider>
        </ToastProvider>
      </GameProvider>,
    );
    const general = pick("Booster général");
    expect(general).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Chargement")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    // Un toucher sur le sachet n'ouvre rien tant que le jeu n'est pas chargé.
    fireEvent.click(general);
    expect(screen.queryByRole("dialog")).toBeNull();

    arrive(snapshot);
    expect(
      await screen.findByRole("heading", {
        name: `${MAX_FREE_BOOSTERS} boosters à ouvrir`,
      }),
    ).toBeInTheDocument();
    // Le même sachet, gardé : rien n'est redessiné à l'arrivée du joueur.
    expect(pick("Booster général")).toBe(general);
  });

  it("laisse le portillon gérer un pseudo à choisir", async () => {
    const repositories = createInMemoryRepositories(createSeededRng(5));
    render(
      <GameProvider repositories={repositories}>
        <ToastProvider describeError={gameErrorMessage}>
          <BoosterOpeningProvider>
            <BoosterScreen />
          </BoosterOpeningProvider>
        </ToastProvider>
      </GameProvider>,
    );
    expect(await screen.findByLabelText("Pseudo")).toBeInTheDocument();
    expect(
      screen.queryByRole("group", { name: "Choix du booster" }),
    ).toBeNull();
  });

  it("arrive sur le booster général : ouvrir, révéler, ranger", async () => {
    const user = userEvent.setup();
    const { player } = await renderScreen();
    expect(pick("Booster général")).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("heading", {
        name: `${MAX_FREE_BOOSTERS} boosters à ouvrir`,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Réserve pleine")).toBeInTheDocument();

    await user.click(pick("Ouvrir le booster"));
    await user.click(await findReveal());
    await user.click(
      await screen.findByRole("button", { name: "Ranger dans leur région" }),
    );
    expect(
      await screen.findByRole("heading", {
        name: `${MAX_FREE_BOOSTERS - 1} boosters à ouvrir`,
      }),
    ).toBeInTheDocument();
    expect((await player.get()).collection).toHaveLength(BOOSTER_SIZE);
    // Les cartes rejoignent leur région sur Le Tour, une image plus tard.
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledExactlyOnceWith("/tour"),
    );
  });

  it("change de sachet au toucher d'un voisin et aux flèches du clavier", async () => {
    const user = userEvent.setup();
    const { openBooster } = await renderScreen();
    await user.click(pick("Booster régional"));
    expect(
      screen.getByRole("heading", { name: "Booster régional" }),
    ).toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(pick("Booster général")).toHaveFocus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(
      screen.getByRole("heading", { name: "Booster VIP" }),
    ).toBeInTheDocument();
    expect(openBooster).not.toHaveBeenCalled();
  });

  it("suit le doigt : le sachet le plus proche du centre est choisi", async () => {
    // jsdom ne met rien en page : trois sachets de 200 px dans une rangée de 200.
    const PACK_PX = 200;
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(
      PACK_PX,
    );
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(PACK_PX);
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(
      function (this: HTMLElement) {
        return (
          [...(this.parentElement?.children ?? [])].indexOf(this) * PACK_PX
        );
      },
    );
    const user = userEvent.setup();
    const { shelf, openBooster } = await renderScreen();
    const dragTo = (scrollLeft: number) => {
      shelf.scrollLeft = scrollLeft;
      fireEvent.scroll(shelf);
    };
    dragTo(1.2 * PACK_PX);
    expect(pick("Booster général")).toHaveAttribute("aria-pressed", "true");
    // Rangée retenue entre deux sachets : un toucher n'ouvre rien.
    await user.click(pick("Booster général"));
    expect(openBooster).not.toHaveBeenCalled();
    dragTo(1.8 * PACK_PX);
    expect(pick("Booster VIP")).toHaveAttribute("aria-pressed", "true");
    dragTo(PACK_PX);
    await waitFor(async () => {
      await user.click(pick("Booster général"));
      expect(openBooster).toHaveBeenCalledOnce();
    });
    vi.restoreAllMocks();
  });

  it("ouvre d'un toucher sur le sachet choisi, sauf s'il coûte des lingots", async () => {
    const user = userEvent.setup();
    const { openBooster, openLocalBooster } = await renderScreen({
      arrival: () => ({ ingots: 500 }),
    });
    await user.click(pick("Booster régional"));
    await user.click(pick("Booster régional"));
    expect(openLocalBooster).not.toHaveBeenCalled();
    await user.click(pick("Booster général"));
    await user.click(pick("Booster général"));
    expect(openBooster).toHaveBeenCalledOnce();
  });

  describe("missions de bienvenue", () => {
    it("montrent la première mission au nouveau joueur", async () => {
      await renderScreen();
      // Avant tout booster : la première mission, à faire.
      expect(
        screen.getByRole("button", { name: /^Bienvenue 1\/2/ }),
      ).toHaveTextContent("Ouvrir votre premier booster");
    });

    it("mènent au panneau Missions, où la mission se récupère", async () => {
      const user = userEvent.setup();
      const { player } = await renderScreen({ alreadyOpened: 1 });
      await user.click(
        screen.getByRole("button", { name: /^Bienvenue 1\/2.*À récupérer/ }),
      );
      const sheet = screen.getByRole("dialog", { name: "Missions du jour" });
      const welcome = within(sheet).getByRole("region", { name: "Bienvenue" });
      await user.click(
        within(welcome).getByRole("button", {
          name: /^Récupérer Ouvrir votre premier booster/,
        }),
      );
      await waitFor(async () =>
        expect((await player.get()).welcomeMissions[0]?.status).toBe("claimed"),
      );
    });

    it("disparaissent une fois toutes récupérées", async () => {
      await renderScreen({ arrival: nothingToClaim });
      expect(
        screen.queryByRole("button", { name: /^Bienvenue/ }),
      ).not.toBeInTheDocument();
    });
  });

  describe("réserve vide", () => {
    const empty = { alreadyOpened: MAX_FREE_BOOSTERS };

    it("propose d'abord les récompenses à prendre", async () => {
      const user = userEvent.setup();
      await renderScreen({ ...empty, arrival: () => ({ ingots: 500 }) });
      expect(
        screen.getByRole("heading", { name: "Réserve vide" }),
      ).toBeInTheDocument();
      expect(await screen.findByRole("timer")).toBeInTheDocument();
      await user.click(
        screen.getByRole("button", { name: /Prendre mes récompenses/ }),
      );
      expect(
        screen.getByRole("dialog", { name: "Récompenses" }),
      ).toBeInTheDocument();
    });

    it("puis l'échange de lingots, prix affiché", async () => {
      await renderScreen({
        ...empty,
        arrival: (snapshot) => ({ ...nothingToClaim(snapshot), ingots: 100 }),
      });
      expect(
        screen.getByRole("button", { name: /1 booster contre 100 ?lingots/ }),
      ).toBeEnabled();
    });

    it("sinon les missions", async () => {
      const user = userEvent.setup();
      await renderScreen({
        ...empty,
        arrival: (snapshot) => ({ ...nothingToClaim(snapshot), ingots: 0 }),
      });
      await user.click(
        screen.getByRole("button", { name: "Gagner des lingots" }),
      );
      expect(
        screen.getByRole("dialog", { name: "Missions du jour" }),
      ).toBeInTheDocument();
    });
  });

  describe("booster régional", () => {
    it("ouvre un booster du département choisi, à son prix", async () => {
      const user = userEvent.setup();
      const { openLocalBooster } = await renderScreen({
        arrival: () => ({ ingots: 500 }),
      });
      await user.click(pick("Booster régional"));
      expect(
        screen.getByRole("button", { name: /Ouvrir.*150 ?lingots/ }),
      ).toBeEnabled();

      await user.click(screen.getByRole("button", { name: /^Territoire/ }));
      const picker = screen.getByRole("dialog", { name: "Quel territoire ?" });
      await user.click(
        within(picker).getByRole("button", { name: /^Département/ }),
      );
      await user.click(
        within(picker).getByRole("button", { name: /^Haute-Garonne/ }),
      );
      expect(
        screen.getByRole("heading", { name: "Booster départemental" }),
      ).toBeInTheDocument();
      await user.click(
        screen.getByRole("button", { name: /Ouvrir.*200 ?lingots/ }),
      );
      expect(openLocalBooster).toHaveBeenCalledWith({
        kind: "department",
        id: "31",
      });
      await findReveal();
    });

    it("sans assez de lingots, dit combien il manque et où en gagner", async () => {
      const user = userEvent.setup();
      const { openLocalBooster } = await renderScreen({
        arrival: () => ({ ingots: 40 }),
      });
      await user.click(pick("Booster régional"));
      const start = screen.getByRole("button", {
        name: /Ouvrir.*150 ?lingots/,
      });
      await user.click(start);
      expect(openLocalBooster).not.toHaveBeenCalled();
      const shortage = screen.getByRole("dialog", {
        name: "Il manque 110 lingots",
      });
      expect(
        within(shortage).getByRole("button", { name: "Voir mes missions" }),
      ).toBeInTheDocument();

      // L'écran quitté reste en mémoire : son panneau ne doit pas l'attendre.
      const shop = within(shortage).getByRole("link", {
        name: "Voir la boutique",
      });
      shop.addEventListener("click", (event) => event.preventDefault());
      await user.click(shop);
      expect(shortage).not.toHaveAttribute("open");

      await user.click(start);
      await user.click(
        screen.getByRole("button", { name: /^Prendre mes récompenses/ }),
      );
      expect(
        screen.getByRole("dialog", { name: "Récompenses" }),
      ).toBeInTheDocument();
    });
  });

  describe("booster VIP", () => {
    const vip = (booster: PlayerSnapshot["vip"]["booster"]) => ({
      arrival: (snapshot: PlayerSnapshot) => ({
        vip: { ...snapshot.vip, booster },
      }),
    });

    it("prêt : s'ouvre", async () => {
      const user = userEvent.setup();
      const { openVipBooster } = await renderScreen(
        vip({ status: "ready", readyAt: null }),
      );
      await user.click(pick("Booster VIP"));
      await user.click(pick("Ouvrir le booster VIP"));
      expect(openVipBooster).toHaveBeenCalledOnce();
      await findReveal();
    });

    it("en attente : dit quand revenir", async () => {
      const user = userEvent.setup();
      await renderScreen(
        vip({ status: "waiting", readyAt: Date.now() + 5 * HOUR_MS }),
      );
      await user.click(pick("Booster VIP"));
      await waitFor(() =>
        expect(screen.getByRole("timer")).toHaveTextContent(/^[45]:/),
      );
      expect(screen.getByText("Prêt dans")).toBeInTheDocument();
      expect(pick("Ouvrir le booster VIP")).toBeDisabled();
    });

    it("sans pass : montre le pass, sans rien ouvrir", async () => {
      const user = userEvent.setup();
      await renderScreen();
      await user.click(pick("Booster VIP"));
      expect(
        screen.getByRole("link", { name: "Voir le pass VIP" }),
      ).toHaveAttribute("href", "/vip");
    });
  });

  it("mène aux probabilités du tirage", async () => {
    await renderScreen();
    expect(
      screen.getByRole("link", { name: "Probabilités du tirage" }),
    ).toHaveAttribute("href", "/probabilites");
  });
});
