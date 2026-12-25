import {
  buildPackSheet,
  curlStrip,
  TEAR_Y,
  tearFront,
  tearLine,
  type PackSheet,
} from "./pack-geometry";
import { PACK_HEIGHT, PACK_WIDTH } from "./pack-variant";

function pointsOf({ positions }: PackSheet) {
  return Array.from({ length: positions.length / 3 }, (_, index) => ({
    x: positions[index * 3],
    y: positions[index * 3 + 1],
    z: positions[index * 3 + 2],
  }));
}

describe("buildPackSheet", () => {
  const front = buildPackSheet("body", 1);
  const back = buildPackSheet("body", -1);
  const strip = buildPackSheet("strip", 1);

  it("tient dans les dimensions du sachet", () => {
    for (const { x, y } of [...pointsOf(front), ...pointsOf(strip)]) {
      expect(Math.abs(x)).toBeLessThanOrEqual(PACK_WIDTH / 2 + 1e-4);
      expect(Math.abs(y)).toBeLessThanOrEqual(PACK_HEIGHT / 2 + 1e-4);
    }
  });

  it("est bombé au milieu, où se trouvent les cartes", () => {
    const middle = (sheet: PackSheet) =>
      pointsOf(sheet).filter(({ x, y }) => Math.abs(x) < 1 && Math.abs(y) < 1);
    for (const { z } of middle(front)) expect(z).toBeGreaterThan(0.3);
    for (const { z } of middle(back)) expect(z).toBeLessThan(-0.3);
  });

  it("raccorde exactement le corps et la bande le long de la déchirure", () => {
    const columns = 201;
    const lastBodyRow = pointsOf(front).slice(-columns);
    const firstStripRow = pointsOf(strip).slice(0, columns);
    lastBodyRow.forEach((point, column) => {
      expect(point.x).toBeCloseTo(firstStripRow[column].x, 5);
      expect(point.y).toBeCloseTo(firstStripRow[column].y, 5);
      expect(point.z).toBeCloseTo(firstStripRow[column].z, 5);
    });
  });

  it("oriente les normales vers l'extérieur", () => {
    const averageZ = ({ normals }: PackSheet) =>
      normals.reduce((sum, value, i) => sum + (i % 3 === 2 ? value : 0), 0) /
      (normals.length / 3);
    expect(averageZ(front)).toBeGreaterThan(0.5);
    expect(averageZ(back)).toBeLessThan(-0.5);
  });
});

describe("tearLine", () => {
  it("est irrégulière, mais reste près de sa hauteur moyenne", () => {
    const heights = Array.from({ length: 60 }, (_, i) => tearLine(i / 10 - 3));
    expect(new Set(heights).size).toBeGreaterThan(30);
    for (const height of heights)
      expect(Math.abs(height - TEAR_Y)).toBeLessThan(0.1);
  });
});

describe("curlStrip", () => {
  const rest = buildPackSheet("strip", 1);
  const curl = (progress: number) => {
    const positions = new Float32Array(rest.positions.length);
    const normals = new Float32Array(rest.normals.length);
    curlStrip(rest, tearFront(progress), positions, normals);
    return { positions, normals };
  };

  it("ne bouge pas tant que rien n'est déchiré", () => {
    expect(curl(0).positions).toEqual(rest.positions);
  });

  it("soulève la partie déchirée et laisse l'autre en place", () => {
    const { positions } = curl(0.5);
    const last = rest.positions.length - 3;
    // Premier sommet : à gauche, déjà arraché. Dernier : à droite, intact.
    expect(positions[2]).toBeGreaterThan(rest.positions[2] + 0.5);
    expect([...positions.slice(last)]).toEqual([...rest.positions.slice(last)]);
  });

  it("garde des normales de longueur 1", () => {
    const { normals } = curl(1);
    for (let i = 0; i < normals.length; i += 300)
      expect(
        Math.hypot(normals[i], normals[i + 1], normals[i + 2]),
      ).toBeCloseTo(1, 3);
  });
});
