/** Images observées avant de juger : une demi-seconde sur un appareil lent. */
const SAMPLE_SIZE = 8;
/** Au-delà, le sachet saccade et l'écran répond mal au doigt. */
const SLOW_FRAME_MS = 80;

export interface FrameBudget {
  /** À appeler à chaque image, avec son heure ; définitif une fois vrai. */
  readonly isTooSlow: (time: number) => boolean;
}

/**
 * L'appareil suit-il le rythme ? On regarde la médiane des dernières images :
 * un à-coup isolé (retour sur l'application, chargement) ne compte pas.
 */
export function createFrameBudget(): FrameBudget {
  let last: number | null = null;
  let steps: readonly number[] = [];
  let isSlow = false;
  return {
    isTooSlow: (time) => {
      if (isSlow) return true;
      if (last !== null) steps = [...steps, time - last].slice(-SAMPLE_SIZE);
      last = time;
      if (steps.length < SAMPLE_SIZE) return false;
      const median = steps.toSorted((a, b) => a - b)[SAMPLE_SIZE / 2];
      isSlow = median > SLOW_FRAME_MS;
      return isSlow;
    },
  };
}
