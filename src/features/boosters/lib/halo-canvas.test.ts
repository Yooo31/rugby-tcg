import { BACK_RAYS, drawLight, FRONT_RAYS } from "./halo-canvas";

/** Contexte factice : jsdom n'a pas de canvas. */
function fakeContext(hasConic = true) {
  const stops: number[] = [];
  const styles: unknown[] = [];
  const gradient = () => ({
    addColorStop: (offset: number) => stops.push(offset),
  });
  const context = {
    canvas: { width: 100, height: 100 },
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    fillRect: vi.fn(() => styles.push(context.fillStyle)),
    createRadialGradient: gradient,
    fillStyle: "" as unknown,
    ...(hasConic ? { createConicGradient: gradient } : {}),
  };
  return {
    context: context as unknown as CanvasRenderingContext2D,
    stops,
    styles,
  };
}

describe("drawLight", () => {
  it("teinte le halo à la couleur de la rareté", () => {
    const { context, styles } = fakeContext();
    drawLight(context, "gold", { hasGlow: true, rays: null, raysStrength: 0 });
    expect(styles.at(-1)).toBe("gold");
  });

  it.each([FRONT_RAYS, BACK_RAYS])("garde les rayons dans le tour", (rays) => {
    const { context, stops, styles } = fakeContext();
    drawLight(context, "gold", { hasGlow: false, rays, raysStrength: 1 });
    expect(stops.length).toBeGreaterThanOrEqual((3 * 360) / rays.period);
    expect(stops.every((offset) => offset >= 0 && offset <= 1)).toBe(true);
    expect(styles).toContain("gold");
  });

  it("garde le halo, sans rayons, sur un navigateur ancien", () => {
    const { context, styles } = fakeContext(false);
    drawLight(context, "gold", {
      hasGlow: true,
      rays: FRONT_RAYS,
      raysStrength: 1,
    });
    // Le dégradé du halo, puis sa teinte.
    expect(styles).toHaveLength(2);
  });
});
