import { existsSync } from "node:fs";
import { join } from "node:path";
import { packImage, packTextures, type PackVariant } from "./pack-variant";

const VARIANTS: readonly PackVariant[] = ["general", "regional", "vip"];

/** Fichier servi par Next.js depuis `public/` pour une adresse du site. */
const publicFile = (url: string) => join(process.cwd(), "public", url);

describe("visuels des sachets", () => {
  // Une image absente ne casse rien au build : le sachet resterait vide à l'écran.
  it.each(VARIANTS)("le sachet %s a son image et ses textures", (variant) => {
    const files = [packImage(variant), ...Object.values(packTextures(variant))];
    for (const file of files) expect(existsSync(publicFile(file))).toBe(true);
  });

  it("donne à chaque sachet sa propre impression", () => {
    const arts = VARIANTS.map((variant) => packTextures(variant).art);
    expect(new Set(arts).size).toBe(VARIANTS.length);
  });
});
