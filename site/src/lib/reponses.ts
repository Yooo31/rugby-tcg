/**
 * Première phrase des pages de clubs : elle répond au titre et se comprend
 * seule, car un moteur de recherche ou une IA peut n'en citer que celle-là.
 */
import { SAISON, type ClubDuSite, type Lieu } from "./catalogue";

/** « On compte 17 clubs de rugby en Haute-Garonne… » */
export function repondreLieu({
  dans,
  clubs,
}: Pick<Lieu, "dans" | "clubs">): string {
  const [club] = clubs;
  if (club && clubs.length === 1)
    return `Un seul club de rugby joue ${dans} entre le Top 14 et la Fédérale 3 : ${club.nom}, à ${club.ville}, en ${club.division}, pour la saison ${SAISON}.`;
  return `On compte ${clubs.length} clubs de rugby ${dans} entre le Top 14 et la Fédérale 3, pour la saison ${SAISON}.`;
}

interface Division {
  readonly nom: string;
  readonly rang: number;
  readonly clubs: readonly ClubDuSite[];
}

/** « 14 clubs de rugby jouent en Top 14… » */
export function repondreDivision(
  { nom, rang, clubs }: Division,
  derniere: boolean,
): string {
  const niveau =
    rang === 1
      ? "le plus haut niveau du rugby français"
      : `le ${rang}e niveau du rugby français`;
  const suite = derniere ? ", juste au-dessus des championnats régionaux" : "";
  return `${clubs.length} clubs de rugby jouent en ${nom} pour la saison ${SAISON} : c’est ${niveau}${suite}.`;
}
