/** Images observées avant de juger un ralentissement modéré : une demi-seconde sur un appareil lent. */
const SAMPLE_SIZE = 8;
/** Au-delà, le sachet saccade et l'écran répond mal au doigt. */
const SLOW_FRAME_MS = 80;
/**
 * Une seule image plus longue que cela suffit à renoncer : deux images par
 * seconde ne font plus une animation, et attendre huit images de cette durée
 * imposerait plusieurs secondes de saccades (près de 20 s à 2 s l'image,
 * recette #99). Un appareil normal, une fois lancé, n'en approche pas : ses
 * pires à-coups (ramasse-miettes, décodage d'une image) restent sous 200 ms.
 */
const STALL_FRAME_MS = 500;
/**
 * Écarts du démarrage, au lancement et à chaque reprise de la boucle : le
 * processeur graphique y lie les shaders et reçoit les textures (reflets, dos
 * de carte). Mesuré sur Chromium sans carte graphique (rendu logiciel), une
 * machine tout à fait capable y met trois images d'environ 750 ms avant de
 * tourner à 60 images par seconde. Ils n'entrent pas dans la médiane.
 */
const STARTUP_STEPS = 3;
/**
 * Seule une image du démarrage plus longue que cela fait renoncer : le double
 * du démarrage mesuré, et un appareil à 2 s l'image est repéré dès la
 * première, sans attendre la fin du démarrage.
 */
const STARTUP_STALL_MS = 1500;

interface FrameBudget {
  /** À appeler à chaque image, avec son heure ; définitif une fois vrai. */
  readonly isTooSlow: (time: number) => boolean;
  /**
   * La boucle s'est arrêtée (onglet masqué, sachet hors de l'écran, ouverture) :
   * l'écart jusqu'à la prochaine image n'est pas une image lente.
   */
  readonly suspend: () => void;
}

/**
 * L'appareil suit-il le rythme ? Une image interminable suffit à trancher ;
 * sinon on regarde la médiane des dernières images, où un à-coup isolé ne
 * compte pas. Au démarrage, et à chaque reprise, la tolérance est plus large.
 */
export function createFrameBudget(): FrameBudget {
  let last: number | null = null;
  let steps: readonly number[] = [];
  let startup = STARTUP_STEPS;
  let isSlow = false;

  const judge = (step: number): boolean => {
    if (step > STALL_FRAME_MS) return true;
    steps = [...steps, step].slice(-SAMPLE_SIZE);
    if (steps.length < SAMPLE_SIZE) return false;
    return steps.toSorted((a, b) => a - b)[SAMPLE_SIZE / 2] > SLOW_FRAME_MS;
  };

  return {
    isTooSlow: (time) => {
      if (isSlow) return true;
      const previous = last;
      last = time;
      if (previous === null) return false;
      const step = time - previous;
      if (startup > 0) {
        startup -= 1;
        isSlow = step > STARTUP_STALL_MS;
      } else isSlow = judge(step);
      return isSlow;
    },
    suspend: () => {
      last = null;
      steps = [];
      startup = STARTUP_STEPS;
    },
  };
}
