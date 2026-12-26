import type { Rng } from "@/lib/rng";

/** Éclats de la révélation, en part de la largeur de la carte et en secondes. */
const SPEED = 1.7;
const DRAG = 1.6;
const GRAVITY = 0.7;
const LIFE = { min: 0.6, spread: 0.9 };
const WHITE_SHARE = 0.4;

export interface Spark {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Temps restant et durée totale. */
  readonly life: number;
  readonly span: number;
  readonly isWhite: boolean;
}

/** Gerbe qui part du milieu de la carte dans toutes les directions. */
export function createBurst(count: number, rng: Rng): Spark[] {
  return Array.from({ length: count }, () => {
    const angle = rng() * Math.PI * 2;
    const speed = SPEED * (0.3 + rng());
    const span = LIFE.min + rng() * LIFE.spread;
    return {
      x: (rng() - 0.5) * 0.6,
      y: (rng() - 0.5) * 0.6,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - SPEED * 0.4,
      life: span,
      span,
      isWhite: rng() < WHITE_SHARE,
    };
  });
}

/** Éclats encore allumés, `seconds` plus tard. */
export function advanceBurst(
  sparks: readonly Spark[],
  seconds: number,
): Spark[] {
  const slow = Math.max(0, 1 - DRAG * seconds);
  return sparks
    .map((spark) => ({
      ...spark,
      x: spark.x + spark.vx * seconds,
      y: spark.y + spark.vy * seconds,
      vx: spark.vx * slow,
      vy: spark.vy * slow + GRAVITY * seconds,
      life: spark.life - seconds,
    }))
    .filter(({ life }) => life > 0);
}
