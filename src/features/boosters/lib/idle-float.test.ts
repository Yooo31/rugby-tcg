import { floatPose } from "./idle-float";

describe("floatPose", () => {
  it("part immobile, exactement comme l'image qu'il remplace", () => {
    const { y, rotation } = floatPose(0);
    expect([y, ...rotation]).toEqual([0, 0, 0, 0]);
  });

  it("flotte en continu, doucement et sans à-coup", () => {
    const FRAME_MS = 16;
    let previous = floatPose(0);
    let travelled = 0;
    for (let at = FRAME_MS; at < 30_000; at += FRAME_MS) {
      const pose = floatPose(at);
      const step = Math.abs(pose.y - previous.y);
      expect(step).toBeLessThan(0.005);
      expect(Math.abs(pose.y)).toBeLessThan(0.2);
      for (const angle of pose.rotation)
        expect(Math.abs(angle)).toBeLessThan(0.1);
      travelled += step;
      previous = pose;
    }
    expect(travelled).toBeGreaterThan(2);
  });
});
