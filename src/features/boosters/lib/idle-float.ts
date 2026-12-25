import { smoothstep } from "./pack-geometry";

/** Le flottement s'installe en douceur : l'image du sachet, elle, est immobile. */
const SETTLE_MS = 1500;

/** Amplitude (centimètres ou radians) et durée d'un aller-retour. */
const LIFT = { size: 0.16, period: 4200 };
const TURN = { size: 0.07, period: 7300 };
const NOD = { size: 0.03, period: 6100 };
const ROLL = { size: 0.018, period: 5300 };

interface FloatPose {
  readonly y: number;
  /** Rotations autour des axes x, y et z. */
  readonly rotation: readonly [number, number, number];
}

function wave(
  { size, period }: { readonly size: number; readonly period: number },
  elapsed: number,
): number {
  return size * Math.sin((elapsed / period) * Math.PI * 2);
}

/** Le sachet flotte tout seul, en continu : il ne suit ni le doigt ni la souris. */
export function floatPose(elapsed: number): FloatPose {
  const settled = smoothstep(0, SETTLE_MS, elapsed);
  return {
    y: settled * wave(LIFT, elapsed),
    rotation: [
      settled * wave(NOD, elapsed),
      settled * wave(TURN, elapsed),
      settled * wave(ROLL, elapsed),
    ],
  };
}
