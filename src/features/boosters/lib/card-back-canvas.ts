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

interface BackDesign {
  readonly top: string;
  readonly bottom: string;
  readonly mark: string;
  readonly ring: string;
  readonly isDashed?: boolean;
  /** Halo : centre (en part de la carte), rayon et couleur. */
  readonly glow: readonly [x: number, y: number, radius: number, color: string];
  /** Bandes répétées, verticales ou horizontales. */
  readonly bands?: {
    readonly color: string;
    readonly step: number;
    readonly size: number;
    readonly isHorizontal?: boolean;
  };
}

const DESIGNS: Readonly<Record<CardBackId, BackDesign>> = {
  "back-pitch": {
    top: "#0c1f17",
    bottom: "#060d0a",
    mark: "#37d67f",
    ring: "#37d67f8c",
    glow: [0.5, 0.5, 0.6, "#1fae5f60"],
    bands: { color: "#37d67f14", step: 18, size: 9 },
  },
  "back-night": {
    top: "#0b1630",
    bottom: "#04070f",
    mark: "#cfe9ff",
    ring: "#cfe9ff80",
    glow: [0.5, 1.1, 0.7, "#1fae5f4d"],
  },
  "back-chalk": {
    top: "#24302b",
    bottom: "#151d1a",
    mark: "#eef4f0",
    ring: "#eef4f0b3",
    isDashed: true,
    glow: [0.3, 0.3, 0.5, "#eef4f024"],
  },
  "back-leather": {
    top: "#6e3d1d",
    bottom: "#2c160a",
    mark: "#f3dfb8",
    ring: "#f3dfb8a6",
    glow: [0.4, 0.3, 0.8, "#a8693a"],
    bands: { color: "#3b1f0d", step: 4.4, size: 1.4, isHorizontal: true },
  },
};

function fill(
  context: CanvasRenderingContext2D,
  style: string | CanvasGradient,
) {
  context.fillStyle = style;
  context.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawBackground(context: CanvasRenderingContext2D, design: BackDesign) {
  const base = context.createLinearGradient(0, 0, 0, HEIGHT);
  base.addColorStop(0, design.top);
  base.addColorStop(1, design.bottom);
  fill(context, base);

  const [x, y, radius, color] = design.glow;
  const center = [x * WIDTH, y * HEIGHT] as const;
  const glow = context.createRadialGradient(
    ...center,
    0,
    ...center,
    radius * WIDTH,
  );
  glow.addColorStop(0, color);
  glow.addColorStop(1, "transparent");
  fill(context, glow);

  if (!design.bands) return;
  const { color: band, step, size, isHorizontal } = design.bands;
  context.fillStyle = band;
  for (let at = 0; at < HEIGHT; at += step * UNIT) {
    if (isHorizontal) context.fillRect(0, at, WIDTH, size * UNIT);
    else context.fillRect(at, 0, size * UNIT, HEIGHT);
  }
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
