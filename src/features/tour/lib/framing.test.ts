import { DEPARTMENT_OUTLINES } from "../data/outlines";
import { MAP_VIEW, openArea, outlineBox, zoomOn } from "./framing";

const corner = (
  zoom: { scale: number; x: number; y: number },
  x: number,
  y: number,
) => [zoom.scale * x + zoom.x, zoom.scale * y + zoom.y];

describe("outlineBox", () => {
  it("suit les pas relatifs d'un tracé, îles comprises", () => {
    expect(outlineBox(["M10 20l5 0 0 7-5 0z", "M30-4l2 2-1 1z"])).toEqual({
      x: 10,
      y: -4,
      width: 22,
      height: 31,
    });
  });

  it("tient tous les départements dans la vue de la France", () => {
    const france = outlineBox(Object.values(DEPARTMENT_OUTLINES));
    expect(Object.keys(DEPARTMENT_OUTLINES)).toHaveLength(96);
    expect(france.x).toBeGreaterThanOrEqual(MAP_VIEW.x);
    expect(france.y).toBeGreaterThanOrEqual(MAP_VIEW.y);
    expect(france.x + france.width).toBeLessThanOrEqual(
      MAP_VIEW.x + MAP_VIEW.width,
    );
    expect(france.y + france.height).toBeLessThanOrEqual(
      MAP_VIEW.y + MAP_VIEW.height,
    );
  });
});

describe("openArea", () => {
  const map = { x: 0, y: 68, width: 390, height: 540 };

  it("est au-dessus d'une fiche posée en bas (téléphone)", () => {
    expect(openArea(map, { x: 0, y: 400, width: 390, height: 300 })).toEqual({
      x: 0,
      y: 68,
      width: 390,
      height: 332,
    });
  });

  it("est à côté d'une fiche posée sur le bord (grand écran)", () => {
    const wide = { x: 0, y: 68, width: 1280, height: 700 };
    expect(openArea(wide, { x: 820, y: 300, width: 440, height: 480 })).toEqual(
      { x: 0, y: 68, width: 820, height: 700 },
    );
  });

  it("est toute la carte sans rien devant", () => {
    expect(openArea(map, null)).toEqual(map);
  });
});

describe("zoomOn", () => {
  // Une carte de 640 × 612 : un point du dessin y vaut un pixel, décalé de la vue.
  const map = { x: 0, y: 0, width: 640, height: 612 };
  const free = { x: 0, y: 0, width: 640, height: 300 };

  it("centre la cible dans la place libre, sans l'en faire dépasser", () => {
    const target = { x: 100, y: 200, width: 100, height: 100 };
    const zoom = zoomOn(target, map, free);
    const [left, top] = corner(
      zoom,
      target.x - MAP_VIEW.x,
      target.y - MAP_VIEW.y,
    );
    const [right, bottom] = corner(
      zoom,
      target.x + target.width - MAP_VIEW.x,
      target.y + target.height - MAP_VIEW.y,
    );
    expect((left! + right!) / 2).toBeCloseTo(320);
    expect((top! + bottom!) / 2).toBeCloseTo(150);
    expect(zoom.scale).toBeGreaterThan(1);
    expect(top).toBeGreaterThan(0);
    expect(bottom).toBeLessThan(300);
  });

  it("tient compte du décalage d'une carte plus haute que large", () => {
    // La France (612 de haut) est centrée dans 1012 : 200 de vide au-dessus.
    const tall = { ...map, height: 1012 };
    const target = { x: 100, y: 200, width: 100, height: 100 };
    const zoom = zoomOn(target, tall, { ...tall, height: 400 });
    const [, middle] = corner(zoom, 0, 200 + 250 - MAP_VIEW.y);
    expect(middle).toBeCloseTo(200);
  });

  it("limite le grossissement d'un tout petit territoire", () => {
    const zoom = zoomOn({ x: 300, y: 150, width: 2, height: 2 }, map, map);
    expect(zoom.scale).toBe(6);
  });

  it("ne retourne jamais la carte quand il ne reste aucune place", () => {
    const target = { x: 100, y: 200, width: 100, height: 100 };
    expect(zoomOn(target, map, { ...map, height: 0 }).scale).toBeGreaterThan(0);
  });
});
