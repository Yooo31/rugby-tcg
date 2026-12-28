/** Blasons du jeu en fichiers SVG. Le sigle y est tracé : une image SVG ne charge pas de police. */
import { readFileSync } from "node:fs";
import opentype from "opentype.js";
import { crestDesign, crestSvgMarkup } from "@/features/cards/lib/crest";
import type { ClubDuSite } from "./catalogue";

const fichier = readFileSync("assets/sigle.ttf");
const police = opentype.parse(
  fichier.buffer.slice(
    fichier.byteOffset,
    fichier.byteOffset + fichier.byteLength,
  ),
);

/** Sans sigle : c'est la question du quiz. */
export const blasonMuet = ({ jeu }: ClubDuSite) =>
  crestSvgMarkup(crestDesign(jeu));

export function blason(club: ClubDuSite): string {
  const { initials, initialsLayout, ink, field } = crestDesign(club.jeu);
  const { size, y } = initialsLayout;
  const largeur = police.getAdvanceWidth(initials, size);
  // Hauteur des capitales de la police : de quoi centrer le sigle sur `y`.
  const capitales =
    (police.charToGlyph("H").getBoundingBox().y2 * size) / police.unitsPerEm;
  const trace = police
    .getPath(initials, 50 - largeur / 2, y + capitales / 2, size)
    .toPathData(1);
  return blasonMuet(club).replace(
    "</svg>",
    `<path d="${trace}" fill="${ink}" stroke="${field}" stroke-width="${size / 5}" stroke-linejoin="round" paint-order="stroke"/></svg>`,
  );
}
