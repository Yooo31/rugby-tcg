import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PackScene } from "../lib/pack-scene";
import { BoosterStage } from "./BoosterStage";

const createPackScene = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("../lib/pack-scene", () => ({ createPackScene }));
vi.mock("../lib/card-back-canvas", () => ({
  drawCardBack: () => document.createElement("canvas"),
}));

const opened = {
  cards: [
    { clubId: "pau", rarity: "epic", isNewClub: true, isNewCard: true },
    { clubId: "lyon", rarity: "common", isNewClub: true, isNewCard: true },
  ],
  special: null,
} as const;

/** Scène de test : `open` ne se termine que par `finish`. */
function fakeScene() {
  let finish = () => {};
  const scene = {
    canvas: document.createElement("canvas"),
    resize: vi.fn(),
    setWaiting: vi.fn(),
    setVariant: vi.fn<PackScene["setVariant"]>(async () => {}),
    open: vi.fn(() => new Promise<void>((resolve) => (finish = resolve))),
    skip: vi.fn(() => finish()),
    arrive: vi.fn(),
    reset: vi.fn(),
    dispose: vi.fn(),
  } satisfies PackScene;
  return scene;
}

function renderStage(props: Partial<Parameters<typeof BoosterStage>[0]> = {}) {
  const handlers = { onOpen: vi.fn(), onDone: vi.fn() };
  const element = (extra = props) => (
    <BoosterStage
      variant="general"
      isSpent={false}
      isOpening={false}
      opened={null}
      {...handlers}
      {...extra}
    />
  );
  const view = render(element());
  return {
    ...handlers,
    ...view,
    update: (extra: typeof props) => view.rerender(element(extra)),
  };
}

describe("BoosterStage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    createPackScene.mockReset();
    vi.restoreAllMocks();
  });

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
  }

  it("sans WebGL, montre l'image puis passe à la révélation", async () => {
    const { container, onDone, update } = renderStage();
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "/boosters/general.webp",
    );
    update({ isOpening: true, opened });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Meilleure carte : épique",
    );
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce(), {
      timeout: 2000,
    });
    expect(createPackScene).not.toHaveBeenCalled();
  });

  it("ne charge pas la 3D si le joueur réduit les animations", async () => {
    pretend3D({ reducedMotion: true });
    const { onDone } = renderStage({ isOpening: true, opened });
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce(), {
      timeout: 2000,
    });
    expect(createPackScene).not.toHaveBeenCalled();
  });

  it("joue l'ouverture du bon sachet, que l'on peut passer", async () => {
    const user = userEvent.setup();
    pretend3D();
    const scene = fakeScene();
    createPackScene.mockResolvedValue(scene);
    const { onDone, update, unmount } = renderStage();
    await waitFor(() => expect(scene.canvas.isConnected).toBe(true));

    update({ variant: "vip", isOpening: true, opened });
    const skip = await screen.findByRole("button", { name: "Passer" });
    expect(scene.setVariant).toHaveBeenCalledWith("vip");
    await waitFor(() =>
      expect(scene.open).toHaveBeenCalledWith(
        expect.objectContaining({ cards: 2 }),
      ),
    );
    expect(onDone).not.toHaveBeenCalled();

    await user.click(skip);
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    unmount();
    await waitFor(() => expect(scene.dispose).toHaveBeenCalled());
  });

  it("donne ses cartes au joueur même si la 3D échoue", async () => {
    pretend3D();
    const scene = fakeScene();
    scene.open.mockRejectedValue(new Error("contexte perdu"));
    createPackScene.mockResolvedValue(scene);
    const { onDone } = renderStage({ isOpening: true, opened });
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  });

  it("n'ouvre jamais le mauvais sachet : ses images tardent, il passe à la révélation", async () => {
    pretend3D();
    const scene = fakeScene();
    scene.setVariant.mockImplementation((variant) =>
      variant === "vip" ? new Promise(() => {}) : Promise.resolve(),
    );
    createPackScene.mockResolvedValue(scene);
    const { container, onDone } = renderStage({
      variant: "vip",
      isOpening: true,
      opened,
    });
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce(), {
      timeout: 5000,
    });
    expect(scene.open).not.toHaveBeenCalled();
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "/boosters/vip.webp",
    );
  }, 8000);

  it("enchaîne en plein écran : le sachet suivant y arrive sans attendre le serveur", async () => {
    pretend3D();
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 200, 350),
    );
    const scene = fakeScene();
    createPackScene.mockResolvedValue(scene);
    const { update } = renderStage();
    await waitFor(() => expect(scene.canvas.isConnected).toBe(true));
    update({ isOpening: true, startsInOverlay: true });
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(scene.arrive).toHaveBeenCalledOnce());
    expect(dialog).toContainElement(scene.canvas);
    // Retour à la page : un sachet neuf y reprend sa place et sa taille.
    expect(scene.canvas.style.width).toBe("100%");
    update({ isOpening: false, startsInOverlay: false });
    await waitFor(() => expect(scene.reset).toHaveBeenCalled());
    expect(dialog).not.toContainElement(scene.canvas);
    expect(scene.canvas.style.width).toBe("136%");
    expect(scene.resize).toHaveBeenLastCalledWith(
      expect.objectContaining({ width: 200 * 1.36 }),
    );
  });

  it("rouvre le plein écran si le navigateur le ferme de force", async () => {
    pretend3D();
    const scene = fakeScene();
    createPackScene.mockResolvedValue(scene);
    renderStage({ isOpening: true, opened });
    const dialog = await screen.findByRole<HTMLDialogElement>("dialog");
    act(() => dialog.close());
    expect(dialog.open).toBe(true);
  });

  it("se passe avec la touche Échap", async () => {
    pretend3D();
    const scene = fakeScene();
    createPackScene.mockResolvedValue(scene);
    const { onDone } = renderStage({ isOpening: true, opened });
    await waitFor(() => expect(scene.open).toHaveBeenCalled());
    const dialog = screen.getByRole("dialog");
    // Trop tôt : l'appui visait l'étape d'avant.
    fireEvent(dialog, new Event("cancel"));
    expect(scene.skip).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 750));
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  });

  it("revient à l'image et recrée la scène si la carte graphique est perdue", async () => {
    pretend3D();
    const scenes = [fakeScene(), fakeScene()];
    createPackScene.mockResolvedValueOnce(scenes[0]);
    createPackScene.mockResolvedValueOnce(scenes[1]);
    renderStage();
    await waitFor(() => expect(scenes[0].canvas.isConnected).toBe(true));
    const onLost = createPackScene.mock.calls[0][2] as () => void;
    act(onLost);
    await waitFor(() => expect(scenes[1].canvas.isConnected).toBe(true));
    expect(scenes[0].dispose).toHaveBeenCalled();
  });

  it("s'en tient à l'image quand la carte graphique est perdue sans cesse", async () => {
    pretend3D();
    const scenes: ReturnType<typeof fakeScene>[] = [];
    createPackScene.mockImplementation(async () => {
      scenes.push(fakeScene());
      return scenes.at(-1);
    });
    const { onDone, update } = renderStage();
    // Trois reprises, puis on renonce à la quatrième perte.
    for (let loss = 0; loss < 4; loss += 1) {
      await waitFor(() => expect(scenes[loss]?.canvas.isConnected).toBe(true));
      act(createPackScene.mock.calls[loss][2] as () => void);
    }
    await waitFor(() => expect(scenes[3].canvas.isConnected).toBe(false));
    update({ isOpening: true, opened });
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce(), {
      timeout: 2000,
    });
    expect(scenes).toHaveLength(4);
    expect(scenes[3].open).not.toHaveBeenCalled();
  });

  it("abandonne l'ouverture si le joueur quitte l'écran avant qu'elle commence", async () => {
    pretend3D();
    const scene = fakeScene();
    let deliver: (loaded: PackScene) => void = () => {};
    createPackScene.mockReturnValue(
      new Promise<PackScene>((resolve) => (deliver = resolve)),
    );
    const { onDone, unmount } = renderStage({ isOpening: true, opened });
    await waitFor(() => expect(createPackScene).toHaveBeenCalled());
    unmount();
    deliver(scene);
    await waitFor(() => expect(scene.dispose).toHaveBeenCalled());
    expect(scene.open).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("s'ouvre d'un clic sur le sachet, sauf réserve vide", async () => {
    const user = userEvent.setup();
    const { container, onOpen, update } = renderStage();
    const image = container.querySelector("img") as HTMLImageElement;
    await user.click(image);
    expect(onOpen).toHaveBeenCalledOnce();
    update({ isSpent: true });
    await user.click(image);
    expect(onOpen).toHaveBeenCalledOnce();
  });
});
