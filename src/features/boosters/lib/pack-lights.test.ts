import { Vector3 } from "three";
import { createSparks } from "./pack-lights";

const BURST = { count: 10, speed: 2, spread: 0 };

describe("createSparks", () => {
  const alive = ({ points }: ReturnType<typeof createSparks>) =>
    Array.from(points.geometry.getAttribute("life").array).filter(
      (life) => life > 0,
    ).length;

  it("allume des éclats, puis les laisse s'éteindre", () => {
    const sparks = createSparks();
    expect(alive(sparks)).toBe(0);
    sparks.emit(new Vector3(1, 2, 0), BURST);
    expect(alive(sparks)).toBe(BURST.count);
    for (let step = 0; step < 40; step += 1) sparks.update(0.05);
    expect(alive(sparks)).toBe(0);
  });

  it("les éloigne de leur point de départ", () => {
    const sparks = createSparks();
    sparks.emit(new Vector3(1, 2, 0), { ...BURST, count: 1 });
    const position = sparks.points.geometry.getAttribute("position");
    const start = new Vector3().fromBufferAttribute(position, 0);
    sparks.update(0.05);
    const end = new Vector3().fromBufferAttribute(position, 0);
    expect(end.distanceTo(start)).toBeGreaterThan(0);
  });

  it("s'éteint d'un coup pour laisser place au sachet suivant", () => {
    const sparks = createSparks();
    sparks.emit(new Vector3(), BURST);
    sparks.clear();
    expect(alive(sparks)).toBe(0);
  });

  it("réutilise sa réserve au lieu de grossir", () => {
    const sparks = createSparks();
    sparks.emit(new Vector3(), { ...BURST, count: 1000 });
    expect(alive(sparks)).toBe(200);
  });
});
