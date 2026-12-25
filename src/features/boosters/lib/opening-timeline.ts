import { smoothstep } from "./pack-geometry";

/**
 * Déroulé de l'ouverture, en fonction du temps écoulé et de rien d'autre :
 * déchirure, bande qui s'envole, lumière, cartes qui montent, sachet qui tombe.
 */

/** Débuts et durées, en millisecondes. */
const TEAR = { start: 120, length: 640 };
const STRIP_START = TEAR.start + TEAR.length;
const MOUTH_LENGTH = 520;
const RISE_LENGTH = 1050;
/** Décalage entre deux cartes qui sortent. */
const RISE_STAGGER = 75;
const SINK_LENGTH = 1250;
const GATHER_LENGTH = 600;
const FADE_LENGTH = 220;
const CENTER_LENGTH = 450;

/** Distances, en centimètres du sachet. */
export const SINK_DEPTH = 7.4;
const FALL_DEPTH = 20;

export interface OpeningPlan {
  /** Nombre de cartes qui sortent. */
  readonly cards: number;
  /** Suspense entre la lumière et la sortie des cartes, en millisecondes. */
  readonly suspense: number;
}

export interface OpeningPose {
  /** Passage de la place du sachet dans la page au centre de l'écran (0 à 1). */
  readonly center: number;
  readonly tear: number;
  /** Écartement des deux films (0 à 1). */
  readonly mouth: number;
  readonly glow: number;
  /** Bascule du sachet vers le joueur, en radians. */
  readonly lean: number;
  readonly packY: number;
  /** Temps écoulé depuis l'envol de la bande ; négatif avant. */
  readonly stripMs: number;
  /** Sortie de chaque carte (0 dans le sachet, 1 dehors). */
  readonly rise: readonly number[];
  /** Cartes rassemblées au centre de l'écran (0 à 1). */
  readonly gather: number;
  readonly opacity: number;
}

function ease(start: number, length: number, elapsed: number): number {
  return smoothstep(start, start + length, elapsed);
}

/** Ouverture qui dépasse un peu sa cible avant de s'y poser. */
function overshoot(start: number, length: number, elapsed: number): number {
  const x = Math.min(1, Math.max(0, (elapsed - start) / length));
  return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
}

function openingMarks({ cards, suspense }: OpeningPlan) {
  const rise = STRIP_START + MOUTH_LENGTH + suspense;
  const gather = rise + RISE_LENGTH + RISE_STAGGER * (cards - 1);
  return { rise, gather, end: gather + GATHER_LENGTH };
}

export function openingDuration(plan: OpeningPlan): number {
  return openingMarks(plan).end;
}

export function openingPose(elapsed: number, plan: OpeningPlan): OpeningPose {
  const marks = openingMarks(plan);
  const tear = ease(TEAR.start, TEAR.length, elapsed);
  const isTorn = elapsed >= STRIP_START;
  const burst = isTorn ? overshoot(STRIP_START, MOUTH_LENGTH, elapsed) : 0;
  const sink = ease(marks.rise, SINK_LENGTH, elapsed);
  const fall = ease(marks.gather, GATHER_LENGTH, elapsed);
  return {
    center: ease(0, CENTER_LENGTH, elapsed),
    tear,
    mouth: 0.35 * tear + 0.65 * burst,
    glow: (0.75 * tear + 1.35 * burst) * (1 - fall),
    lean: 0.34 * ease(STRIP_START, MOUTH_LENGTH, elapsed) - 0.22 * sink,
    packY: -SINK_DEPTH * sink - FALL_DEPTH * fall,
    stripMs: elapsed - STRIP_START,
    rise: Array.from({ length: plan.cards }, (_, index) =>
      ease(marks.rise + index * RISE_STAGGER, RISE_LENGTH, elapsed),
    ),
    gather: fall,
    opacity: 1 - ease(marks.end - FADE_LENGTH, FADE_LENGTH, elapsed),
  };
}
