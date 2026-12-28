export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Le joueur a demandé à réduire les animations ; faux si le navigateur l'ignore. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia?.(REDUCED_MOTION).matches ?? false;
}
