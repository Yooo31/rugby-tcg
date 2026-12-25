import { createSeededRng } from "@/lib/rng";
import { advanceBurst, createBurst } from "./spark-burst";

describe("gerbe d'éclats", () => {
  const burst = createBurst(60, createSeededRng(1));

  it("part de la carte et s'étend", () => {
    const spread = (sparks: typeof burst) =>
      sparks.reduce((sum, { x, y }) => sum + Math.hypot(x, y), 0) /
      sparks.length;
    expect(burst).toHaveLength(60);
    expect(spread(advanceBurst(burst, 0.2))).toBeGreaterThan(spread(burst));
  });

  it("s'éteint entièrement", () => {
    let sparks = burst;
    for (let step = 0; step < 40; step += 1)
      sparks = advanceBurst(sparks, 0.05);
    expect(sparks).toHaveLength(0);
  });
});
