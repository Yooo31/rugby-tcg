import { createHash } from "node:crypto";
import { CLUB_IDENTITIES } from "@/data/catalog/identity";
import { SAISON, type ClubDuSite } from "./catalogue";

/** Ce que l'annuaire montre d'un club. La forme récente n'y est pas : le site ne l'affiche pas. */
const affiche = ({ jeu, departement, region, division }: ClubDuSite) => ({
  id: jeu.id,
  nom: jeu.name,
  ville: jeu.city,
  code: jeu.department,
  departement,
  region,
  division,
  couleurs: [jeu.colors.primary, jeu.colors.secondary, jeu.colors.tertiary],
  sigle: jeu.initials,
  blason: [jeu.crest?.shape, jeu.crest?.pattern, jeu.crest?.symbol],
  // Les chiffres des couleurs écartent les fiches à confirmer.
  fiche: CLUB_IDENTITIES[jeu.id]?.colors,
  aConfirmer: Boolean(CLUB_IDENTITIES[jeu.id]?.toConfirm),
});

/**
 * Empreinte des données affichées, date comprise : reprendre une empreinte sans
 * changer la date ne suffit donc pas. L'ordre du catalogue n'y joue pas.
 */
export function empreinte(
  date: string,
  clubs: readonly ClubDuSite[],
  saison = SAISON,
): string {
  const donnees = clubs
    .map(affiche)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return createHash("sha256")
    .update(JSON.stringify([date, saison, donnees]))
    .digest("hex")
    .slice(0, 16);
}
