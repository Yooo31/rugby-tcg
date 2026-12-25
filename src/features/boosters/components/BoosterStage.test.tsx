import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PackScene } from "../lib/pack-scene";
import { BoosterStage } from "./BoosterStage";

const createPackScene = vi.hoisted(() => vi.fn());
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
    point: vi.fn(),
    setWaiting: vi.fn(),
    setVariant: vi.fn(async () => undefined),
    open: vi.fn(() => new Promise<void>((resolve) => (finish = resolve))),
    skip: vi.fn(() => finish()),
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
