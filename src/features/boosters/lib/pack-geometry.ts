import { hashString } from "@/lib/rng";
import { PACK_HEIGHT, PACK_WIDTH } from "./pack-variant";

/**
 * Forme du sachet en 3D : film bombé par les cartes, plis de tension, soudures
 * crantées. Calcul pur, sans three : `pack-scene.ts` en fait des maillages.
 * Unités : le centimètre. L'origine est au centre du sachet.
 */

/** Hauteur d'une soudure, en haut et en bas. */
const SEAL = 0.95;
/** Bas de la soudure du haut : au-delà, le film est plat. */
const BODY_EDGE = PACK_HEIGHT / 2 - SEAL;
/** Hauteur moyenne de la déchirure, juste sous la soudure du haut. */
export const TEAR_Y = BODY_EDGE - 0.32;

/** Demi-épaisseur du sachet en son milieu. */
const BULGE = 0.5;
/** Écart minimal entre les deux films, pour qu'ils ne se croisent jamais. */
const MIN_THICKNESS = 0.02;
/** Pas des nervures de la soudure et de ses dents. */
const RIDGE_STEP = 0.17;
const TOOTH_STEP = 0.2;
const TOOTH_DEPTH = 0.13;
/** La déchirure part juste avant le bord et finit juste après. */
const TEAR_OVERRUN = 0.01;
/** Rayon de l'enroulement de la bande qu'on arrache. */
const CURL_RADIUS = 2.5;
/** Sens dans lequel la bande se soulève : vers le haut et vers le joueur. */
const CURL_UP = { y: 0.55, z: 0.835 };

/** Finesse du maillage : assez de colonnes pour dessiner les dents. */
const COLUMNS = 200;
const ROWS = { body: 130, strip: 30 };

/** Film avant (1) ou arrière (-1). */
export type PackSide = 1 | -1;
export type PackPart = keyof typeof ROWS;

export interface PackSheet {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly indices: Uint16Array;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function smoothstep(from: number, to: number, value: number): number {
  const x = clamp01((value - from) / (to - from));
  return x * x * (3 - 2 * x);
}

/** Taille de la table de hasard du bruit (puissance de deux). */
const NOISE_SIZE = 64;
const NOISE = Float32Array.from(
  { length: NOISE_SIZE * NOISE_SIZE },
  (_, index) => (hashString(`pli-${index}`) % 1000) / 1000,
);

function noiseAt(column: number, row: number): number {
  const mask = NOISE_SIZE - 1;
  return NOISE[(row & mask) * NOISE_SIZE + (column & mask)];
}

/** Bruit doux entre 0 et 1, toujours le même au même endroit. */
function noise(x: number, y: number): number {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const u = smoothstep(0, 1, x - column);
  const v = smoothstep(0, 1, y - row);
  const top = noiseAt(column, row) * (1 - u) + noiseAt(column + 1, row) * u;
  const bottom =
    noiseAt(column, row + 1) * (1 - u) + noiseAt(column + 1, row + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Bruit en arêtes : le profil d'un pli. */
function crease(x: number, y: number): number {
  return 1 - Math.abs(2 * noise(x, y) - 1);
}

/** Relief du film : plis qui partent des soudures, plis libres, froissures. */
function wrinkles(x: number, y: number, side: PackSide): number {
  const fromSeal = BODY_EDGE - Math.abs(y);
  if (fromSeal <= 0) return 0;
  // Les plis de tension diffèrent en haut et en bas ; les autres traversent.
  const free = side * 37;
  const seed = free + (y > 0 ? 11 : 0);
  const fan = x / (1 + fromSeal * 0.1);
  const tension = Math.exp(-fromSeal * 0.75) * smoothstep(0, 0.16, fromSeal);
  const edge = smoothstep(0.72, 1, Math.abs(x) / (PACK_WIDTH / 2));
  return (
    tension * 0.13 * (crease(fan * 1.5 + seed, fromSeal * 0.22 + seed) - 0.6) +
    tension * 0.055 * (crease(fan * 3.7 + seed, fromSeal * 0.4) - 0.5) +
    0.024 *
      crease(x * 0.62 + y * 0.42 + free, (y * 0.62 - x * 0.42) * 0.13) ** 4 +
    0.018 *
      crease(x * 0.95 - y * 0.4 + free, (y * 0.95 + x * 0.4) * 0.12) ** 5 +
    0.045 *
      edge *
      (crease(free, y * 1.25) - 0.55) *
      smoothstep(0, 0.8, fromSeal)
  );
}

/** Épaisseur donnée par les cartes : nulle aux bords et aux soudures. */
function bulge(x: number, y: number): number {
  const fromSeal = BODY_EDGE - Math.abs(y);
  const across = Math.min(1, Math.abs(x) / (PACK_WIDTH / 2));
  return (
    BULGE *
    smoothstep(-0.05, 2.3, fromSeal) ** 0.8 *
    (1 - across ** 3.6) ** 0.62
  );
}

/** Nervures verticales de la soudure ; `depth` va de 0 (corps) à 1 (bord). */
function sealRidges(x: number, depth: number): number {
  const wave = Math.sin((x * Math.PI * 2) / RIDGE_STEP);
  return (
    0.012 +
    0.02 * wave * smoothstep(0, 0.12, depth) * smoothstep(1, 0.88, depth)
  );
}

/** Position du film avant ou arrière pour un point (x, y) du sachet à plat. */
function packPoint(
  x: number,
  y: number,
  side: PackSide,
): readonly [number, number, number] {
  const height = Math.abs(y);
  const depth = clamp01((height - BODY_EDGE) / SEAL);
  const fade = 1 - clamp01(Math.abs(x) / (PACK_WIDTH / 2)) ** 14;
  const swell = bulge(x, y);
  // Les plis s'effacent là où le film est trop mince pour les contenir.
  const folds = wrinkles(x, y, side) * fade * smoothstep(0, 0.14, swell);
  const thickness =
    depth > 0 ? sealRidges(x, depth) * fade : MIN_THICKNESS + swell + folds;
  // Les soudures ondulent un peu : un sachet n'est jamais parfaitement plat.
  const sway =
    0.1 *
    Math.sin(x * side * 0.9 + (y > 0 ? 0 : 2)) *
    smoothstep(PACK_HEIGHT / 2 - 2.2, PACK_HEIGHT / 2, height);
  const phase = ((x / TOOTH_STEP) % 1) + 1;
  const tooth = Math.abs((phase % 1) * 2 - 1) * TOOTH_DEPTH;
  // Gonflé, le corps est un peu moins large que ses soudures.
  const waist = 1 - 0.036 * smoothstep(0, 2.6, BODY_EDGE - height);
  return [
    x * waist * side,
    y - Math.sign(y) * tooth * depth * depth,
    thickness * side + sway,
  ];
}

/** Hauteur de la déchirure à cette abscisse : une ligne irrégulière. */
export function tearLine(x: number): number {
  return (
    TEAR_Y +
    0.1 * (noise(x * 2.3 + 9, 3) - 0.5) +
    0.07 * (noise(x * 11, 7) - 0.5)
  );
}

/** Colonnes resserrées vers les bords, là où le film tourne. */
function columnX(column: number): number {
  const t = (column / COLUMNS) * 2 - 1;
  return ((0.45 * t + 0.55 * Math.sin((t * Math.PI) / 2)) * PACK_WIDTH) / 2;
}

function rowY(part: PackPart, x: number, progress: number): number {
  const tear = tearLine(x);
  const edge = PACK_HEIGHT / 2;
  return part === "strip"
    ? tear + (edge - tear) * progress
    : -edge + (tear + edge) * progress;
}

/** Écart utilisé pour mesurer la pente du film. */
const SLOPE_STEP = 0.02;

/** Normale du film, d'après ses voisins immédiats. */
function packNormal(
  x: number,
  y: number,
  side: PackSide,
  point: readonly [number, number, number],
): readonly [number, number, number] {
  // Au bord, on mesure vers l'intérieur.
  const stepX = x > 0 ? -SLOPE_STEP : SLOPE_STEP;
  const stepY = y > 0 ? -SLOPE_STEP : SLOPE_STEP;
  const across = packPoint(x + stepX, y, side);
  const along = packPoint(x, y + stepY, side);
  const sign = Math.sign(stepX * stepY);
  const [ax, ay, az] = across.map((value, axis) => value - point[axis]);
  const [bx, by, bz] = along.map((value, axis) => value - point[axis]);
  const normal = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  const length = Math.hypot(...normal) || 1;
  const [nx, ny, nz] = normal.map((value) => (value * sign) / length);
  return [nx, ny, nz];
}

function gridIndices(columns: number, rows: number): Uint16Array {
  const indices: number[] = [];
  for (let row = 0; row < rows; row += 1)
    for (let column = 0; column < columns; column += 1) {
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      indices.push(a, a + 1, b + 1, a, b + 1, b);
    }
  return Uint16Array.from(indices);
}

/** Films déjà calculés : la forme ne change jamais, le calcul est long. */
const SHEETS = new Map<string, PackSheet>();

/**
 * Un film du sachet, coupé d'avance le long de la déchirure : `body` reste,
 * `strip` est la bande qui s'arrache. Les deux se rejoignent exactement. Partagé : ne pas le modifier.
 */
export function buildPackSheet(part: PackPart, side: PackSide): PackSheet {
  const key = `${part}:${side}`;
  const known = SHEETS.get(key);
  if (known) return known;
  const sheet = computePackSheet(part, side);
  SHEETS.set(key, sheet);
  return sheet;
}

function computePackSheet(part: PackPart, side: PackSide): PackSheet {
  const rows = ROWS[part];
  const count = (COLUMNS + 1) * (rows + 1);
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  let vertex = 0;
  for (let row = 0; row <= rows; row += 1)
    for (let column = 0; column <= COLUMNS; column += 1) {
      const x = columnX(column);
      // Le film arrière est vu en miroir : même déchirure, abscisse opposée.
      const y = rowY(part, x * side, row / rows);
      const point = packPoint(x, y, side);
      positions.set(point, vertex * 3);
      normals.set(packNormal(x, y, side, point), vertex * 3);
      uvs.set([x / PACK_WIDTH + 0.5, y / PACK_HEIGHT + 0.5], vertex * 2);
      vertex += 1;
    }
  return { positions, normals, uvs, indices: gridIndices(COLUMNS, rows) };
}

/** Abscisse du bout de la déchirure, de la gauche (0) à la droite (1). */
export function tearFront(progress: number): number {
  const half = PACK_WIDTH / 2 + TEAR_OVERRUN;
  return -half + clamp01(progress) * 2 * half;
}

/**
 * Enroule la partie déjà arrachée de la bande autour d'un cylindre, sans
 * l'étirer. Écrit dans `positions` et `normals` (ceux du maillage).
 */
export function curlStrip(
  rest: Pick<PackSheet, "positions" | "normals">,
  front: number,
  positions: Float32Array,
  normals: Float32Array,
): void {
  positions.set(rest.positions);
  normals.set(rest.normals);
  const { y: uy, z: uz } = CURL_UP;
  for (let i = 0; i < positions.length; i += 3) {
    const torn = front - rest.positions[i];
    if (torn <= 0) continue;
    const y = rest.positions[i + 1] - TEAR_Y;
    const z = rest.positions[i + 2];
    const lift = y * uy + z * uz;
    const flat = y * uz - z * uy;
    const angle = torn / CURL_RADIUS;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const radius = CURL_RADIUS - lift;
    const raised = CURL_RADIUS - radius * cos;
    positions[i] = front - radius * sin;
    positions[i + 1] = TEAR_Y + raised * uy + flat * uz;
    positions[i + 2] = raised * uz - flat * uy;

    const nx = rest.normals[i];
    const nLift = rest.normals[i + 1] * uy + rest.normals[i + 2] * uz;
    const nFlat = rest.normals[i + 1] * uz - rest.normals[i + 2] * uy;
    const turned = nLift * cos - nx * sin;
    normals[i] = nx * cos + nLift * sin;
    normals[i + 1] = turned * uy + nFlat * uz;
    normals[i + 2] = turned * uz - nFlat * uy;
  }
}
