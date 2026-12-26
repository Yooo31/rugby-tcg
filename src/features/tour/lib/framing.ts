/**
 * Cadrage de la carte : tout se calcule ici, une fois par zoom ; le navigateur
 * anime ensuite la transformation sans repasser par React.
 */

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** À poser en `transform` sur le dessin, origine en haut à gauche. */
interface Zoom {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

/** Partie du repère des contours montrée au repos : la France et sa tranche de terre. */
export const MAP_VIEW: Box = { x: -12, y: -8, width: 640, height: 612 };

/** Air laissé autour d'un territoire cadré, en pixels. */
const FRAME_MARGIN = 16;

/** Au-delà, un tout petit territoire remplirait l'écran d'un aplat. */
const MAX_SCALE = 6;

/** Écran trop bas pour cadrer : la carte reste lisible, quitte à être recouverte. */
const MIN_SCALE = 0.75;

/** Rectangle qui contient des tracés (`M` absolu, puis pas relatifs, comme les contours). */
export function outlineBox(outlines: readonly string[]): Box {
  let [left, top] = [Infinity, Infinity];
  let [right, bottom] = [-Infinity, -Infinity];
  for (const part of outlines.join("").split("M")) {
    const steps = (part.match(/-?[\d.]+/g) ?? []).map(Number);
    let [x, y] = [0, 0];
    for (let index = 0; index + 1 < steps.length; index += 2) {
      x += steps[index]!;
      y += steps[index + 1]!;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

const area = ({ width, height }: Box) =>
  Math.max(0, width) * Math.max(0, height);

/**
 * Place que `cover` laisse à la carte : au-dessus de lui s'il est posé en bas
 * (téléphone), à sa gauche s'il est posé sur le bord (grand écran).
 */
export function openArea(map: Box, cover: Box | null): Box {
  if (!cover) return map;
  const above = { ...map, height: cover.y - map.y };
  const beside = { ...map, width: cover.x - map.x };
  return area(above) >= area(beside) ? above : beside;
}

/**
 * Zoom qui centre `target` (repère des contours) dans `free`. `map` est la
 * place du dessin à l'écran, dans le même repère que `free`.
 */
export function zoomOn(target: Box, map: Box, free: Box): Zoom {
  // Au repos, le dessin tient entier et centré dans sa place (« meet » en SVG).
  const fit = Math.min(
    map.width / MAP_VIEW.width,
    map.height / MAP_VIEW.height,
  );
  const restX = (map.width - MAP_VIEW.width * fit) / 2;
  const restY = (map.height - MAP_VIEW.height * fit) / 2;
  const fill = Math.min(
    (free.width - 2 * FRAME_MARGIN) / (target.width * fit),
    (free.height - 2 * FRAME_MARGIN) / (target.height * fit),
  );
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, fill));
  const centerX = restX + (target.x + target.width / 2 - MAP_VIEW.x) * fit;
  const centerY = restY + (target.y + target.height / 2 - MAP_VIEW.y) * fit;
  return {
    scale,
    x: free.x - map.x + free.width / 2 - scale * centerX,
    y: free.y - map.y + free.height / 2 - scale * centerY,
  };
}
