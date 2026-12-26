import { COSMETICS, type CosmeticIdOf } from "@/domain";
import { drawCardBack } from "./card-back-canvas";

/** Contexte de dessin factice : note les appels, jsdom n'a pas de canvas. */
function recordDrawing() {
  const calls: { method: string; args: unknown[] }[] = [];
  const context = new Proxy({} as Record<string, unknown>, {
    get: (target, method: string) =>
      target[method] ??
      ((...args: unknown[]) => {
        calls.push({ method, args });
        return { addColorStop: vi.fn() };
      }),
    set: (target, property: string, value) => {
      target[property] = value;
      return true;
    },
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    context as unknown as RenderingContext,
  );
  return calls;
}

const backs = COSMETICS.filter(({ kind }) => kind === "card-back").map(
  ({ id }) => id as CosmeticIdOf<"card-back">,
);

describe("drawCardBack", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(backs)("dessine le dos %s avec la marque du jeu", (id) => {
    const calls = recordDrawing();
    drawCardBack(id, "sans-serif");
    const texts = calls
      .filter(({ method }) => method === "fillText")
      .map(({ args }) => args[0]);
    expect(texts).toEqual(["RUGBY", "TCG"]);
  });

  it("donne à chaque dos son propre dessin", () => {
    const drawings = backs.map((id) => {
      const calls = recordDrawing();
      drawCardBack(id, "sans-serif");
      return JSON.stringify(calls);
    });
    expect(new Set(drawings).size).toBe(backs.length);
  });
});
