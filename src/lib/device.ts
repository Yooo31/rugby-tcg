/** Ce que le navigateur dit de l'appareil, lu au même endroit par tout le jeu. */

export interface Device {
  readonly userAgent: string;
  /** `navigator.maxTouchPoints` : un iPad récent se présente comme un Mac. */
  readonly maxTouchPoints: number;
}

export function isIosDevice({ userAgent, maxTouchPoints }: Device): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

export const isAndroidDevice = ({ userAgent }: Pick<Device, "userAgent">) =>
  /Android/.test(userAgent);

/** Le jeu est-il ouvert depuis son icône ? Safari a longtemps eu son propre signal. */
export const isOpenedFromIcon = (): boolean =>
  (window.matchMedia?.("(display-mode: standalone)").matches ?? false) ||
  (navigator as Navigator & { readonly standalone?: boolean }).standalone ===
    true;
