/**
 * Lumière du halo, dessinée une fois dans de petits canvas que la carte
 * graphique agrandit et fait tourner. En dégradés CSS, elle occupait des
 * surfaces plus grandes que l'écran, à pleine résolution : trop pour un téléphone.
 */

/** Couronne de rayons : un rayon par période, le plus fort en son milieu. */
interface RayPattern {
  /** En degrés, dans une période. */
  readonly start: number;
  readonly peak: number;
  readonly end: number;
  readonly period: number;
  /** Part de blanc mêlée à la couleur, de 0 à 1. */
  readonly whiteness: number;
}

export const FRONT_RAYS: RayPattern = {
  start: 4,
  peak: 9,
  end: 14,
  period: 24,
  whiteness: 0,
};
export const BACK_RAYS: RayPattern = {
  start: 10,
  peak: 14,
  end: 18,
  period: 40,
  whiteness: 0.4,
};

/** Force de la lumière selon la distance au centre (0 à 1). */
type Falloff = readonly (readonly [distance: number, alpha: number])[];

const GLOW_FALLOFF: Falloff = [
  [0, 0.9],
  [0.28, 0.45],
  [0.57, 0.14],
  [0.9, 0],
];
const RAYS_FALLOFF: Falloff = [
  [0.19, 1],
  [0.52, 0.4],
  [0.99, 0],
];

function fillAll(context: CanvasRenderingContext2D, style: string) {
  context.fillStyle = style;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
}

function radial(
  context: CanvasRenderingContext2D,
  falloff: Falloff,
): CanvasGradient {
  const middle = context.canvas.width / 2;
  const gradient = context.createRadialGradient(
    middle,
    middle,
    0,
    middle,
    middle,
    middle,
  );
  for (const [distance, alpha] of falloff)
    gradient.addColorStop(distance, `rgb(0 0 0 / ${alpha})`);
  return gradient;
}

/** Une couche de lumière : le halo, des rayons, ou les deux. */
export interface LightLayer {
  readonly hasGlow: boolean;
  readonly rays: RayPattern | null;
  /** Force des rayons, de 0 à 1. */
  readonly raysStrength: number;
}

/** Rayons, en noir : seule leur transparence compte avant la teinte. */
function drawRays(
  context: CanvasRenderingContext2D,
  { start, peak, end, period }: RayPattern,
  strength: number,
) {
  // Absent des navigateurs anciens : le halo suffit.
  if (!("createConicGradient" in context)) return;
  const { width, height } = context.canvas;
  const beams = context.createConicGradient(0, width / 2, height / 2);
  for (let from = 0; from < 360; from += period) {
    beams.addColorStop((from + start) / 360, "rgb(0 0 0 / 0)");
    beams.addColorStop((from + peak) / 360, `rgb(0 0 0 / ${strength})`);
    beams.addColorStop((from + end) / 360, "rgb(0 0 0 / 0)");
  }
  context.fillStyle = beams;
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "destination-in";
  context.fillStyle = radial(context, RAYS_FALLOFF);
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "source-over";
}

export function drawLight(
  context: CanvasRenderingContext2D,
  color: string,
  { hasGlow, rays, raysStrength }: LightLayer,
) {
  const { width, height } = context.canvas;
  context.globalCompositeOperation = "source-over";
  context.clearRect(0, 0, width, height);
  if (rays) drawRays(context, rays, raysStrength);
  if (hasGlow) {
    context.fillStyle = radial(context, GLOW_FALLOFF);
    context.fillRect(0, 0, width, height);
  }
  // Teinte ce qui est déjà dessiné, sans toucher à sa transparence.
  context.globalCompositeOperation = "source-in";
  fillAll(context, color);
  if (rays && rays.whiteness > 0) {
    context.globalCompositeOperation = "source-atop";
    fillAll(context, `rgb(255 255 255 / ${rays.whiteness})`);
  }
}
