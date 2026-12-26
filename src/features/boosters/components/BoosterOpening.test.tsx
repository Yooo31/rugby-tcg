import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity, useState } from "react";
import { ToastProvider } from "@/components/ui/toast";
import { createInMemoryRepositories, type PlayerRepository } from "@/data";
import { BOOSTER_SIZE, MAX_FREE_BOOSTERS } from "@/domain";
import { gameErrorMessage, GameGate, GameProvider } from "@/features/game";
import { createSeededRng } from "@/lib/rng";
import type { BoosterRequest } from "../lib/booster-request";
import type { PackScene } from "../lib/pack-scene";
import type { PackVariant } from "../lib/pack-variant";
import {
  BoosterOpeningProvider,
  useBoosterOpening,
  usePackStand,
} from "./BoosterOpening";

const createPackScene = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("../lib/pack-scene", () => ({ createPackScene }));
vi.mock("../lib/card-back-canvas", () => ({
  drawCardBack: () => document.createElement("canvas"),
}));

/** Au-delà de la garde de 700 ms, un toucher compte de nouveau. */
const AFTER_GUARD_MS = 750;
const OCCITANIE = {
  kind: "local",
  area: { kind: "region", id: "occ" },
} as const;

/** Scène de test : `open` ne se termine que par `skip`. */
function fakeScene() {
  let finish = () => {};
  return {
    canvas: document.createElement("canvas"),
    resize: vi.fn(),
    setWaiting: vi.fn(),
    setPaused: vi.fn<PackScene["setPaused"]>(),
    setVariant: vi.fn<PackScene["setVariant"]>(async () => {}),
    open: vi.fn(() => new Promise<void>((resolve) => (finish = resolve))),
    skip: vi.fn(() => finish()),
    arrive: vi.fn(),
    reset: vi.fn(),
    dispose: vi.fn(),
  } satisfies PackScene;
}

/** jsdom n'a ni WebGL, ni requêtes média, ni polices, ni observateurs. */
function pretend3D({ reducedMotion = false } = {}) {
  vi.stubGlobal("WebGL2RenderingContext", class {});
  vi.stubGlobal("matchMedia", () => ({
    matches: reducedMotion,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { ready: Promise.resolve() },
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 200, 350),
  );
}

/** La place que l'écran Boosters prête à la scène. */
function Stand({ variant }: { readonly variant: PackVariant }) {
  const [isCovered, setIsCovered] = useState(false);
  const [isLeft, setIsLeft] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsCovered((is) => !is)}>
        Panneau
      </button>
      <button type="button" onClick={() => setIsLeft((is) => !is)}>
        Onglet
      </button>
      <Activity mode={isLeft ? "hidden" : "visible"}>
        <Place variant={variant} isCovered={isCovered} />
      </Activity>
    </>
  );
}

function Place(props: {
  readonly variant: PackVariant;
  readonly isCovered: boolean;
}) {
  const { ref, isLive } = usePackStand({ ...props, isSettled: true });
  return <div ref={ref} data-testid="place" data-live={isLive} />;
}

interface Setup {
  readonly request?: BoosterRequest;
  /** Sans place prêtée : un autre écran du jeu (Le Tour). */
  readonly stand?: PackVariant | null;
  readonly player?: (player: PlayerRepository) => Partial<PlayerRepository>;
}

async function renderOpening({
  request = { kind: "general" },
  stand = "general",
  player: override = () => ({}),
}: Setup = {}) {
  const repositories = createInMemoryRepositories(createSeededRng(5));
  const { player } = repositories;
  await player.setUsername("Testeur");
  const onStored = vi.fn();
  function Caller() {
    const { open } = useBoosterOpening();
    return (
      <button type="button" onClick={() => open(request, { onStored })}>
        Ouvrir ici
      </button>
    );
  }
  const view = render(
    <GameProvider
      repositories={{
        ...repositories,
        player: { ...player, ...override(player) },
      }}
    >
      <ToastProvider describeError={gameErrorMessage}>
        <BoosterOpeningProvider>
          <GameGate>
            {() => (
              <>
                {stand ? <Stand variant={stand} /> : null}
                <Caller />
              </>
            )}
          </GameGate>
        </BoosterOpeningProvider>
      </ToastProvider>
    </GameProvider>,
  );
  const opener = await screen.findByRole("button", { name: "Ouvrir ici" });
  return { ...view, opener, onStored, player };
}

/** La scène est chargée et posée sur l'écran. */
async function withScene(scene = fakeScene()) {
  pretend3D();
  createPackScene.mockResolvedValue(scene);
  return scene;
}
const isPosed = () =>
  waitFor(() =>
    expect(screen.getByTestId("place")).toHaveAttribute("data-live", "true"),
  );

const findReveal = () =>
  screen.findByRole("button", { name: "Tout révéler" }, { timeout: 5000 });
const pause = (ms: number) =>
  act(() => new Promise((resolve) => setTimeout(resolve, ms)));

/** Du premier toucher jusqu'au résumé, garde des 700 ms écoulée. */
async function openToSummary(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await findReveal());
  const store = await screen.findByRole("button", { name: /^Ranger/ });
  await waitFor(() => expect(store.closest("[inert]")).toBeNull());
  return store;
}

describe("useBoosterOpening", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    createPackScene.mockReset();
    vi.restoreAllMocks();
  });

  it("ouvre, révèle, puis remet les cartes à l'écran appelant une fois rangées", async () => {
    const user = userEvent.setup();
    const { opener, onStored, player } = await renderOpening({ stand: null });
    await user.click(opener);
    const store = await openToSummary(user);
    expect(onStored).not.toHaveBeenCalled();
    await user.click(store);
    await waitFor(() => expect(onStored).toHaveBeenCalledOnce());
    expect(onStored.mock.calls[0][0]).toHaveLength(BOOSTER_SIZE);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // Le clavier reprend là où il était.
    expect(opener).toHaveFocus();
    expect((await player.get()).collection).toHaveLength(BOOSTER_SIZE);
  });

  it("enchaîne le même type de booster, et range les cartes des deux", async () => {
    const user = userEvent.setup();
    const { opener, onStored } = await renderOpening({ stand: null });
    await user.click(opener);
    await openToSummary(user);
    await user.click(
      screen.getByRole("button", {
        name: `Encore un booster (${MAX_FREE_BOOSTERS - 1})`,
      }),
    );
    await user.click(await openToSummary(user));
    await waitFor(() => expect(onStored).toHaveBeenCalledOnce());
    expect(onStored.mock.calls[0][0]).toHaveLength(2 * BOOSTER_SIZE);
  });

  it("propose d'enchaîner un booster local à son prix, tant qu'il est payable", async () => {
    const user = userEvent.setup();
    const areas: unknown[] = [];
    let ingots = 300;
    const { opener } = await renderOpening({
      request: OCCITANIE,
      stand: null,
      player: (player) => ({
        get: async () => ({ ...(await player.get()), ingots }),
        openLocalBooster: async (area) => {
          areas.push(area);
          ingots -= 150;
          const opening = await player.openBooster();
          return { ...opening, player: { ...opening.player, ingots } };
        },
      }),
    });
    await user.click(opener);
    await openToSummary(user);
    await user.click(
      screen.getByRole("button", { name: /Encore un.*150 ?lingots/ }),
    );
    // Plus assez de lingots : ranger devient le bouton principal, sans détour.
    await openToSummary(user);
    expect(
      screen.queryByRole("button", { name: /Encore un/ }),
    ).not.toBeInTheDocument();
    expect(areas).toEqual([OCCITANIE.area, OCCITANIE.area]);
  });

  it("ne dépense qu'un booster pour un double toucher, au départ comme au résumé", async () => {
    const user = userEvent.setup();
    const spent = vi.fn();
    const { opener } = await renderOpening({
      stand: null,
      player: (player) => ({
        openBooster: () => {
          spent();
          return player.openBooster();
        },
      }),
    });
    act(() => {
      opener.click();
      opener.click();
    });
    await user.click(await findReveal());
    // `inert` : ni le doigt ni le clavier n'atteignent le bouton, jsdom si.
    const again = await screen.findByRole("button", { name: /Encore un/ });
    expect(again.closest("[inert]")).not.toBeNull();
    await waitFor(() => expect(again.closest("[inert]")).toBeNull());
    act(() => {
      again.click();
      again.click();
    });
    await findReveal();
    expect(spent).toHaveBeenCalledTimes(2);
  });

  it("explique un refus et rend la main à l'écran, sans rien ranger", async () => {
    const user = userEvent.setup();
    const { opener, onStored } = await renderOpening({
      stand: null,
      player: () => ({
        openBooster: async () => {
          throw new Error("serveur injoignable");
        },
      }),
    });
    await user.click(opener);
    expect((await screen.findAllByText(/réessayez/i)).length).toBeGreaterThan(
      0,
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(onStored).not.toHaveBeenCalled();
  });

  it("revient au résumé quand le booster suivant est refusé", async () => {
    const user = userEvent.setup();
    let isDown = false;
    const { opener, onStored } = await renderOpening({
      stand: null,
      player: (player) => ({
        openBooster: async () => {
          if (isDown) throw new Error("serveur injoignable");
          return player.openBooster();
        },
      }),
    });
    await user.click(opener);
    await openToSummary(user);
    isDown = true;
    await user.click(screen.getByRole("button", { name: /Encore un/ }));
    const store = await screen.findByRole("button", { name: /^Ranger/ });
    await waitFor(() => expect(store.closest("[inert]")).toBeNull());
    await user.click(store);
    await waitFor(() => expect(onStored).toHaveBeenCalledOnce());
    expect(onStored.mock.calls[0][0]).toHaveLength(BOOSTER_SIZE);
  });
});

describe("ouverture en 3D", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    createPackScene.mockReset();
    vi.restoreAllMocks();
  });

  it("ne charge rien tant qu'aucun sachet n'est demandé", async () => {
    await withScene();
    await renderOpening({ stand: null });
    expect(createPackScene).not.toHaveBeenCalled();
  });

  it("ne charge pas la 3D si le joueur réduit les animations", async () => {
    pretend3D({ reducedMotion: true });
    const user = userEvent.setup();
    const { opener } = await renderOpening();
    await user.click(opener);
    await findReveal();
    expect(createPackScene).not.toHaveBeenCalled();
  });

  it("part du sachet posé sur l'écran, que l'on peut passer, puis l'y ramène neuf", async () => {
    const user = userEvent.setup();
    const scene = await withScene();
    const { opener, unmount } = await renderOpening();
    await isPosed();
    expect(screen.getByTestId("place")).toContainElement(scene.canvas);

    await user.click(opener);
    const skip = await screen.findByRole("button", { name: "Passer" });
    expect(screen.getByRole("dialog")).toContainElement(scene.canvas);
    expect(scene.canvas.style.width).toBe("100%");
    expect(scene.arrive).not.toHaveBeenCalled();
    expect(scene.open).toHaveBeenCalledWith(
      expect.objectContaining({ cards: BOOSTER_SIZE }),
    );
    await user.click(skip);

    await user.click(await openToSummary(user));
    await isPosed();
    await waitFor(() =>
      expect(screen.getByTestId("place")).toContainElement(scene.canvas),
    );
    expect(scene.canvas.style.width).toBe("136%");
    expect(createPackScene).toHaveBeenCalledOnce();
    unmount();
    await waitFor(() => expect(scene.dispose).toHaveBeenCalled());
  }, 10_000);

  it("ne dessine plus dès que les cartes se révèlent, et reprend au retour", async () => {
    const user = userEvent.setup();
    const scene = await withScene();
    const { opener } = await renderOpening();
    await isPosed();
    expect(scene.setPaused).toHaveBeenLastCalledWith(false);
    await user.click(opener);
    await user.click(await screen.findByRole("button", { name: "Passer" }));
    await findReveal();
    expect(scene.setPaused).toHaveBeenLastCalledWith(true);
    await user.click(await openToSummary(user));
    await waitFor(() =>
      expect(scene.setPaused).toHaveBeenLastCalledWith(false),
    );
  }, 10_000);

  it("ne dessine plus sous un panneau, ni sur un écran quitté", async () => {
    const user = userEvent.setup();
    const scene = await withScene();
    await renderOpening();
    await isPosed();
    const panel = screen.getByRole("button", { name: "Panneau" });
    const tab = screen.getByRole("button", { name: "Onglet" });
    await user.click(panel);
    expect(scene.setPaused).toHaveBeenLastCalledWith(true);
    await user.click(panel);
    expect(scene.setPaused).toHaveBeenLastCalledWith(false);
    await user.click(tab);
    expect(scene.setPaused).toHaveBeenLastCalledWith(true);
    expect(scene.canvas.isConnected).toBe(false);
    // Retour : la même scène reprend sa place.
    await user.click(tab);
    await isPosed();
    expect(scene.setPaused).toHaveBeenLastCalledWith(false);
    expect(createPackScene).toHaveBeenCalledOnce();
  });

  it("fait monter le sachet demandé en plein écran sans attendre le serveur", async () => {
    const user = userEvent.setup();
    const scene = await withScene();
    const { opener } = await renderOpening({
      request: { kind: "vip" },
      player: () => ({ openVipBooster: () => new Promise(() => {}) }),
    });
    await isPosed();
    await user.click(opener);
    await waitFor(() => expect(scene.arrive).toHaveBeenCalledOnce());
    expect(screen.getByRole("dialog")).toContainElement(scene.canvas);
    expect(scene.setVariant).toHaveBeenLastCalledWith("vip");
    expect(scene.open).not.toHaveBeenCalled();
  });

  it("donne ses cartes au joueur même si la 3D échoue", async () => {
    const user = userEvent.setup();
    const scene = await withScene();
    scene.open.mockRejectedValue(new Error("contexte perdu"));
    const { opener } = await renderOpening();
    await isPosed();
    await user.click(opener);
    await findReveal();
  });

  it("n'ouvre jamais le mauvais sachet : ses images tardent, il passe à la révélation", async () => {
    const user = userEvent.setup();
    const scene = await withScene();
    scene.setVariant.mockImplementation((variant) =>
      variant === "vip" ? new Promise(() => {}) : Promise.resolve(),
    );
    const { opener, container } = await renderOpening({
      request: { kind: "vip" },
      player: (player) => ({ openVipBooster: player.openBooster }),
    });
    await isPosed();
    await user.click(opener);
    expect(container.querySelector("dialog img")).toHaveAttribute(
      "src",
      "/boosters/vip.webp",
    );
    await findReveal();
    expect(scene.open).not.toHaveBeenCalled();
    expect(scene.arrive).not.toHaveBeenCalled();
  }, 10_000);

  it("rouvre le plein écran si le navigateur le ferme de force", async () => {
    const user = userEvent.setup();
    await withScene();
    const { opener } = await renderOpening();
    await user.click(opener);
    const dialog = await screen.findByRole<HTMLDialogElement>("dialog");
    act(() => dialog.close());
    expect(dialog.open).toBe(true);
  });

  it("se passe avec Échap, sauf si l'appui visait l'étape d'avant", async () => {
    const user = userEvent.setup();
    const scene = await withScene();
    const { opener } = await renderOpening();
    await isPosed();
    await user.click(opener);
    await waitFor(() => expect(scene.open).toHaveBeenCalled());
    const dialog = screen.getByRole("dialog");
    fireEvent(dialog, new Event("cancel"));
    expect(scene.skip).not.toHaveBeenCalled();
    await pause(AFTER_GUARD_MS);
    fireEvent.keyDown(dialog, { key: "Escape" });
    await findReveal();
  });

  it("recrée la scène quand la carte graphique est perdue, puis s'en tient à l'image", async () => {
    const user = userEvent.setup();
    pretend3D();
    const scenes: ReturnType<typeof fakeScene>[] = [];
    createPackScene.mockImplementation(async () => {
      scenes.push(fakeScene());
      return scenes.at(-1);
    });
    const { opener } = await renderOpening();
    // Trois reprises, puis on renonce à la quatrième perte.
    for (let loss = 0; loss < 4; loss += 1) {
      await waitFor(() => expect(scenes[loss]?.canvas.isConnected).toBe(true));
      act(createPackScene.mock.calls[loss][2] as () => void);
    }
    expect(scenes[0].dispose).toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByTestId("place")).toHaveAttribute("data-live", "false"),
    );
    await user.click(opener);
    await findReveal();
    expect(scenes).toHaveLength(4);
    expect(scenes[3].open).not.toHaveBeenCalled();
  });

  it("abandonne l'ouverture si le joueur quitte le jeu avant qu'elle commence", async () => {
    const user = userEvent.setup();
    pretend3D();
    const scene = fakeScene();
    let deliver: (loaded: PackScene) => void = () => {};
    createPackScene.mockReturnValue(
      new Promise<PackScene>((resolve) => (deliver = resolve)),
    );
    const { opener, onStored, unmount } = await renderOpening();
    await user.click(opener);
    await waitFor(() => expect(createPackScene).toHaveBeenCalled());
    unmount();
    deliver(scene);
    await waitFor(() => expect(scene.dispose).toHaveBeenCalled());
    expect(scene.open).not.toHaveBeenCalled();
    expect(onStored).not.toHaveBeenCalled();
  });
});
