/** Les trois sachets du jeu. Visuels dans `public/boosters`. */
export type PackVariant = "general" | "regional" | "vip";

/** Taille du sachet, en centimètres : la même en image et en 3D. */
export const PACK_WIDTH = 6.9;
export const PACK_HEIGHT = 12.1;

const PACK_ASSETS = "/boosters";

/** Le sachet vu de face, pour les pages sans 3D. */
export function packImage(variant: PackVariant): string {
  return `${PACK_ASSETS}/${variant}.webp`;
}

/** Textures du sachet en 3D : impression, finition (rugosité, métal), plis. */
export function packTextures(variant: PackVariant) {
  return {
    art: `${PACK_ASSETS}/${variant}-art.webp`,
    finish: `${PACK_ASSETS}/${variant}-finish.webp`,
    folds: `${PACK_ASSETS}/folds.webp`,
  };
}
