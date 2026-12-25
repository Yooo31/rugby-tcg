import { openingDuration, openingPose } from "./opening-timeline";

const PLAN = { cards: 5, suspense: 150 };

describe("openingPose", () => {
  it("part du sachet fermé, à sa place dans la page", () => {
    expect(openingPose(0, PLAN)).toMatchObject({
      center: 0,
      tear: 0,
      mouth: 0,
      glow: 0,
      packY: -0,
      rise: [0, 0, 0, 0, 0],
      gather: 0,
      opacity: 1,
    });
  });

  it("finit cartes sorties et rassemblées, sachet tombé, lumière éteinte", () => {
    const pose = openingPose(openingDuration(PLAN), PLAN);
    expect(pose).toMatchObject({
      center: 1,
      tear: 1,
      rise: [1, 1, 1, 1, 1],
      gather: 1,
      opacity: 0,
    });
    expect(pose.glow).toBeCloseTo(0);
    expect(pose.packY).toBeLessThan(-20);
  });

  it("fait sortir les cartes l'une après l'autre, une fois le sachet ouvert", () => {
    const poses = Array.from({ length: 80 }, (_, i) =>
      openingPose(i * 50, PLAN),
    );
    for (const { rise, tear } of poses) {
      if (rise[0] > 0) expect(tear).toBe(1);
      expect([...rise].sort((a, b) => b - a)).toEqual(rise);
    }
  });

  it("attend plus longtemps avec du suspense ou une carte de plus", () => {
    const base = openingDuration(PLAN);
    expect(openingDuration({ ...PLAN, suspense: 550 })).toBe(base + 400);
    expect(openingDuration({ ...PLAN, cards: 6 })).toBeGreaterThan(base);
  });
});
