import { statSync } from "node:fs";
import { join } from "node:path";
import { packImage, packTextures, type PackVariant } from "./pack-variant";

/**
 * Budget de poids des visuels du sachet (docs/design-system.md, « Poids »).
 * Le sachet de face s'affiche sur l'écran Boosters et dans les onglets : il
 * compte dans le premier affichage. Les textures 3D ne se chargent qu'avec la
 * scène du sachet, après lui.
 */
const KIB = 1024;
const FACE_BUDGET = 64 * KIB;
const ART_BUDGET = 176 * KIB;
const FINISH_BUDGET = 32 * KIB;
const FOLDS_BUDGET = 16 * KIB;

const VARIANTS: readonly PackVariant[] = ["general", "regional", "vip"];

const sizeOf = (url: string) => statSync(join("public", url)).size;

describe("visuels du sachet", () => {
  it.each(VARIANTS)("%s tient dans son budget", (variant) => {
    const { art, finish, folds } = packTextures(variant);
    expect(sizeOf(packImage(variant))).toBeLessThanOrEqual(FACE_BUDGET);
    expect(sizeOf(art)).toBeLessThanOrEqual(ART_BUDGET);
    expect(sizeOf(finish)).toBeLessThanOrEqual(FINISH_BUDGET);
    expect(sizeOf(folds)).toBeLessThanOrEqual(FOLDS_BUDGET);
  });
});
