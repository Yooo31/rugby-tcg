import type { CosmeticIdOf } from "@/domain";

/**
 * Dos de carte équipé, dessiné pour la scène 3D (WebGL ne lit pas le CSS).
 * Mêmes couleurs que les règles `data-back` de `ClubCard.module.css` : à
 * changer ensemble.
 */

type CardBackId = CosmeticIdOf<"card-back">;

const WIDTH = 500;
const HEIGHT = 700;
/** Un `cqw` de la feuille de style : un centième de la largeur. */
const UNIT = WIDTH / 100;

/** Halo ovale : centre et rayons en part de la carte. */
interface Glow {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
  readonly color: string;
}

interface BackDesign {
  readonly top: string;
  readonly bottom: string;
  readonly mark: string;
  readonly ring: string;
  readonly isDashed?: boolean;
  readonly glows: readonly Glow[];
  /** Bandes répétées, verticales ou horizontales, en `cqw`. */
  readonly bands?: {
    readonly color: string;
    readonly step: number;
    readonly from: number;
    readonly size: number;
    readonly isHorizontal?: boolean;
  };
  /** Traits obliques : angle CSS, début et fin le long du dégradé (0 à 1). */
  readonly strokes?: readonly {
    readonly angle: number;
    readonly from: number;
    readonly to: number;
    readonly color: string;
  }[];
  /** Couture verticale au milieu. */
  readonly seam?: string;
}

const DESIGNS: Readonly<Record<CardBackId, BackDesign>> = {
  "back-pitch": {
    top: "#0c1f17",
    bottom: "#060d0a",
    mark: "#37d67f",
    ring: "#37d67f8c",
    glows: [{ x: 0.5, y: 0.5, rx: 0.56, ry: 0.42, color: "#1fae5f40" }],
    bands: { color: "#37d67f12", step: 18, from: 0, size: 9 },
  },
  "back-night": {
    top: "#0b1630",
    bottom: "#04070f",
    mark: "#cfe9ff",
    ring: "#cfe9ff80",
    glows: [
      { x: 0.5, y: 1.1, rx: 0.49, ry: 0.28, color: "#1fae5f4d" },
      { x: 1, y: 0, rx: 0.32, ry: 0.21, color: "#cfe9ff59" },
      { x: 0, y: 0, rx: 0.32, ry: 0.21, color: "#cfe9ff59" },
    ],
  },
  "back-chalk": {
    top: "#24302b",
    bottom: "#151d1a",
    mark: "#eef4f0",
    ring: "#eef4f0b3",
    isDashed: true,
    glows: [{ x: 0.3, y: 0.3, rx: 0.42, ry: 0.28, color: "#eef4f014" }],
    strokes: [
      { angle: -35, from: 0.565, to: 0.595, color: "#eef4f024" },
      { angle: 35, from: 0.465, to: 0.495, color: "#eef4f02e" },
    ],
  },
  "back-leather": {
    top: "#6e3d1d",
    bottom: "#2c160a",
    mark: "#f3dfb8",
    ring: "#f3dfb8a6",
    glows: [{ x: 0.4, y: 0.3, rx: 0.68, ry: 0.53, color: "#a8693a" }],
    bands: {
      color: "#3b1f0d",
      step: 4.4,
      from: 3,
      size: 1.4,
      isHorizontal: true,
    },
    seam: "#e8c98f",
  },
};

function fill(
  context: CanvasRenderingContext2D,
  style: string | CanvasGradient,
) {
  context.fillStyle = style;
  context.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawGlow(context: CanvasRenderingContext2D, glow: Glow) {
  context.save();
  context.translate(glow.x * WIDTH, glow.y * HEIGHT);
  context.scale(glow.rx * WIDTH, glow.ry * HEIGHT);
  const light = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, glow.color);
  // Même teinte, transparente : pas de gris au bord du halo.
  light.addColorStop(1, `${glow.color.slice(0, 7)}00`);
  context.fillStyle = light;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
}

function drawBands(
  context: CanvasRenderingContext2D,
  { color, step, from, size, isHorizontal }: NonNullable<BackDesign["bands"]>,
) {
  context.fillStyle = color;
  for (let at = from * UNIT; at < HEIGHT; at += step * UNIT) {
    if (isHorizontal) context.fillRect(0, at, WIDTH, size * UNIT);
    else context.fillRect(at, 0, size * UNIT, HEIGHT);
  }
}

/** Un trait de `linear-gradient(angle, …)`, tracé comme le navigateur le place. */
function drawStroke(
  context: CanvasRenderingContext2D,
  { angle, from, to, color }: NonNullable<BackDesign["strokes"]>[number],
) {
  const radians = (angle * Math.PI) / 180;
  const length =
    Math.abs(WIDTH * Math.sin(radians)) + Math.abs(HEIGHT * Math.cos(radians));
  context.save();
  context.translate(WIDTH / 2, HEIGHT / 2);
  context.rotate(radians);
  context.fillStyle = color;
  context.fillRect(
    -HEIGHT,
    (0.5 - to) * length,
    2 * HEIGHT,
    (to - from) * length,
  );
  context.restore();
}

function drawBackground(context: CanvasRenderingContext2D, design: BackDesign) {
  const base = context.createLinearGradient(0, 0, 0, HEIGHT);
  base.addColorStop(0, design.top);
  base.addColorStop(1, design.bottom);
  fill(context, base);
  for (const glow of design.glows) drawGlow(context, glow);
  if (design.bands) drawBands(context, design.bands);
  for (const stroke of design.strokes ?? []) drawStroke(context, stroke);
  if (!design.seam) return;
  context.fillStyle = design.seam;
  context.fillRect((WIDTH - 1.2 * UNIT) / 2, 0, 1.2 * UNIT, HEIGHT);
}

function drawMark(
  context: CanvasRenderingContext2D,
  design: BackDesign,
  fontFamily: string,
) {
  context.translate(WIDTH / 2, HEIGHT / 2);
  context.rotate((-18 * Math.PI) / 180);
  context.strokeStyle = design.ring;
  context.lineWidth = 1.2 * UNIT;
  if (design.isDashed) context.setLineDash([3 * UNIT, 2 * UNIT]);
  context.beginPath();
  context.ellipse(0, 0, 22.4 * UNIT, 30 * UNIT, 0, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = design.mark;
  context.textAlign = "center";
  context.font = `800 ${9.6 * UNIT}px ${fontFamily}`;
  context.fillText("RUGBY", 0, -0.6 * UNIT);
  context.fillText("TCG", 0, 8.2 * UNIT);
}

export function drawCardBack(
  id: CardBackId,
  fontFamily: string,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  // Cadre d'une carte commune : le dos ne trahit jamais la rareté.
  const frame = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  frame.addColorStop(0, "#4a5a68");
  frame.addColorStop(0.55, "#1b252f");
  frame.addColorStop(1, "#3c4b58");
  fill(context, frame);
  const inset = 2.4 * UNIT;
  context.beginPath();
  context.roundRect(
    inset,
    inset,
    WIDTH - 2 * inset,
    HEIGHT - 2 * inset,
    5 * UNIT,
  );
  context.clip();
  drawBackground(context, DESIGNS[id]);
  drawMark(context, DESIGNS[id], fontFamily);
  return canvas;
}
