/** Les chiffres de l'annuaire, calculés à la construction : aucun n'est écrit à la main. */
import { CLUB_IDENTITIES, type ClubIdentity } from "@/data/catalog/identity";
import {
  departmentCodeSchema,
  departmentName,
  type DepartmentCode,
} from "@/domain";
import { dans, type ClubDuSite, type Lieu } from "./catalogue";

/** Tous les départements du modèle : ceux de métropole, Corse comprise. */
const DEPARTEMENTS = departmentCodeSchema.options;

/** « 26 % ». Un lieu qui compte au moins un club n'affiche jamais « 0 % ». */
export function part(nombre: number, total: number): string {
  if (total === 0) return "0 %";
  const arrondi = Math.round((100 * nombre) / total);
  return arrondi === 0 && nombre > 0 ? "< 1 %" : `${arrondi} %`;
}

export interface DepartementCompte {
  readonly code: DepartmentCode;
  readonly nom: string;
  readonly nombre: number;
}

/** Chaque département avec son nombre de clubs, zéro compris, du plus au moins fourni. */
export function parDepartement(
  clubs: readonly Pick<ClubDuSite, "code">[],
): readonly DepartementCompte[] {
  return DEPARTEMENTS.map((code) => ({
    code,
    nom: departmentName(code),
    nombre: clubs.filter((club) => club.code === code).length,
  })).sort((a, b) => b.nombre - a.nombre || a.nom.localeCompare(b.nom, "fr"));
}

export interface Couleurs {
  /** Clubs qui portent chaque couleur, de la plus portée à la moins portée. */
  readonly rangs: readonly { readonly nom: string; readonly nombre: number }[];
  /** Clubs dont la fiche est sûre : le total des parts. */
  readonly connus: number;
  /** Clubs écartés : couleurs inconnues ou à confirmer. */
  readonly ecartes: number;
}

/** « bleu ciel » et « bleu marine » comptent pour du bleu : les sources nomment mal les nuances. */
const famille = (couleur: string) => couleur.split(" ")[0] as string;

/**
 * Couleurs les plus portées, d'après les fiches relues à la main. On lit la
 * fiche et non le catalogue, qui complète d'office une tenue unie par du blanc.
 */
export function couleursPortees(
  clubs: readonly { readonly id: string }[],
  fiches: Readonly<
    Record<string, Pick<ClubIdentity, "colors" | "toConfirm">>
  > = CLUB_IDENTITIES,
): Couleurs {
  const comptes = new Map<string, number>();
  let connus = 0;
  for (const { id } of clubs) {
    const fiche = fiches[id];
    if (!fiche || fiche.toConfirm) continue;
    connus += 1;
    // Un club en bleu ciel et bleu marine ne compte qu'une fois.
    for (const nom of new Set(fiche.colors.map(famille)))
      comptes.set(nom, (comptes.get(nom) ?? 0) + 1);
  }
  return {
    rangs: [...comptes]
      .map(([nom, nombre]) => ({ nom, nombre }))
      .sort((a, b) => b.nombre - a.nombre || a.nom.localeCompare(b.nom, "fr")),
    connus,
    ecartes: clubs.length - connus,
  };
}

const liste = (mots: readonly string[], type: "conjunction" | "disjunction") =>
  new Intl.ListFormat("fr", { type }).format(mots);

const le = (nom: string) => (/^[aeiou]/.test(nom) ? `l’${nom}` : `le ${nom}`);
const majuscule = (texte: string) =>
  texte.charAt(0).toUpperCase() + texte.slice(1);

/** Tous les premiers, à égalité s'il le faut. La liste est déjà triée. */
const enTete = <T extends { readonly nombre: number }>(rangs: readonly T[]) =>
  rangs.filter(({ nombre }) => nombre === rangs[0]?.nombre);

const PERIMETRE = "du Top 14 à la Fédérale 3";

/**
 * Les faits marquants. Chaque phrase se comprend seule, avec sa saison et son
 * périmètre : c'est ainsi qu'elle sera reprise ailleurs.
 */
export function faitsMarquants({
  saison,
  total,
  regions,
  departements,
  couleurs,
}: {
  readonly saison: string;
  readonly total: number;
  /** De la plus fournie à la moins fournie. */
  readonly regions: readonly Pick<Lieu, "dans" | "clubs">[];
  readonly departements: readonly DepartementCompte[];
  readonly couleurs: Couleurs;
}): readonly string[] {
  const deux = regions.slice(0, 2);
  const nombre = deux.reduce((somme, { clubs }) => somme + clubs.length, 0);
  const premiers = enTete(departements);
  const sansClub = departements.filter((d) => d.nombre === 0).length;
  const portees = enTete(couleurs.rangs);
  const plusieurs = portees.length > 1;

  const faits = [
    `En ${saison}, ${nombre} des ${total} clubs de rugby ${PERIMETRE} jouent ${liste(
      deux.map((region) => region.dans),
      "disjunction",
    )}, soit ${part(nombre, total)}.`,
    `En ${saison}, on compte ${premiers[0]?.nombre} clubs de rugby ${PERIMETRE} ${liste(
      premiers.map(({ nom }) => dans(nom)),
      "conjunction",
    )}, ${premiers.length > 1 ? "à égalité, " : ""}plus que dans tout autre département.`,
  ];
  if (sansClub > 0)
    faits.push(
      `En ${saison}, ${sansClub} des ${departements.length} départements de métropole n’${sansClub > 1 ? "ont" : "a"} aucun club de rugby ${PERIMETRE}.`,
    );
  if (portees.length > 0)
    faits.push(
      `${majuscule(
        liste(
          portees.map(({ nom }) => le(nom)),
          "conjunction",
        ),
      )} ${plusieurs ? "sont les couleurs les plus portées" : "est la couleur la plus portée"} par les clubs de rugby ${PERIMETRE} : ${portees[0]?.nombre} clubs sur ${couleurs.connus} aux couleurs connues${plusieurs ? " pour chacune" : ""}, soit ${part(portees[0]?.nombre ?? 0, couleurs.connus)}.`,
    );
  return faits;
}
