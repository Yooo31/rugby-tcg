/** Catalogue du jeu, vu par le site. Lu à la construction seulement : rien de tout cela ne part au navigateur. */
import { CATALOG_SEASON, CLUB_CATALOG } from "@/data/catalog";
import { CLUB_PALETTE } from "@/data/catalog/palette";
import {
  clubInitials,
  clubRegion,
  departmentName,
  getDivision,
  PLAYABLE_DIVISIONS,
  REGIONS,
  regionName,
  type Club as ClubDuJeu,
  type DepartmentCode,
  type RegionId,
} from "@/domain";
import { hashString } from "@/lib/rng";
import type { Club } from "./club";

export const SAISON = CATALOG_SEASON;

export const slug = (texte: string) =>
  texte
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const nomsDeCouleur = new Map<string, string>(
  Object.entries(CLUB_PALETTE).map(([nom, hex]) => [hex, nom]),
);

const muet = (id: string) => hashString(`muet:${id}`).toString(36);

export interface ClubDuSite extends Club {
  readonly jeu: ClubDuJeu;
  readonly code: DepartmentCode;
}

function versSite(jeu: ClubDuJeu): ClubDuSite {
  const { primary, secondary, tertiary } = jeu.colors;
  const region = clubRegion(jeu);
  const couleurs = [primary, secondary, tertiary].flatMap((hex) =>
    hex ? [nomsDeCouleur.get(hex) ?? hex] : [],
  );
  const division = getDivision(jeu.division);
  return {
    jeu,
    code: jeu.department,
    id: jeu.id,
    nom: jeu.name,
    ville: jeu.city,
    departement: departmentName(jeu.department),
    region: regionName(region),
    regionSlug: slug(regionName(region)),
    rang: division.tier,
    division: division.label,
    couleurs,
    cles: [
      jeu.initials ?? clubInitials(jeu.name),
      jeu.department,
      departmentName(jeu.department),
      regionName(region),
    ].join(" "),
    muet: muet(jeu.id),
    neutre: couleurs.join() === "gris,blanc",
  };
}

const alphabetique = new Intl.Collator("fr");

/** Tous les clubs du jeu, de la plus haute division à la plus basse, puis par nom. */
export const CLUBS: readonly ClubDuSite[] = CLUB_CATALOG.map(versSite).sort(
  (a, b) => a.rang - b.rang || alphabetique.compare(a.nom, b.nom),
);

/** En dessous, une page de département n'apprendrait rien de plus que celle de sa région. */
const CLUBS_POUR_UNE_PAGE = 5;

/** « en », « dans les »… : le français ne se devine pas. */
const DANS: Readonly<Record<string, string>> = {
  "Hauts-de-France": "dans les Hauts-de-France",
  "Pays de la Loire": "dans les Pays de la Loire",
  "Grand Est": "dans le Grand Est",
  "Provence-Alpes-Côte d'Azur": "en Provence-Alpes-Côte d’Azur",
  "Pyrénées-Atlantiques": "dans les Pyrénées-Atlantiques",
  "Pyrénées-Orientales": "dans les Pyrénées-Orientales",
  "Hautes-Pyrénées": "dans les Hautes-Pyrénées",
  "Hauts-de-Seine": "dans les Hauts-de-Seine",
  "Bouches-du-Rhône": "dans les Bouches-du-Rhône",
  Landes: "dans les Landes",
  Rhône: "dans le Rhône",
  Var: "dans le Var",
  Tarn: "dans le Tarn",
  Gers: "dans le Gers",
  Vaucluse: "dans le Vaucluse",
  "Puy-de-Dôme": "dans le Puy-de-Dôme",
  Ain: "dans l’Ain",
  Hérault: "dans l’Hérault",
  Essonne: "dans l’Essonne",
  Aude: "dans l’Aude",
  Paris: "à Paris",
};

export const dans = (lieu: string) => DANS[lieu] ?? `en ${lieu}`;

export interface Lieu {
  readonly nom: string;
  readonly slug: string;
  readonly dans: string;
  readonly clubs: readonly ClubDuSite[];
}

const lieu = (nom: string, clubs: readonly ClubDuSite[]): Lieu => ({
  nom,
  slug: slug(nom),
  dans: dans(nom),
  clubs,
});

export const REGIONS_DU_SITE = (Object.keys(REGIONS) as RegionId[])
  .map((id) => ({
    id,
    ...lieu(
      regionName(id),
      CLUBS.filter((c) => c.region === regionName(id)),
    ),
  }))
  .sort((a, b) => b.clubs.length - a.clubs.length);

export const DEPARTEMENTS_DU_SITE = [...new Set(CLUBS.map((c) => c.code))]
  .map((code) => ({
    code,
    ...lieu(
      departmentName(code),
      CLUBS.filter((c) => c.code === code),
    ),
  }))
  .filter(({ clubs }) => clubs.length >= CLUBS_POUR_UNE_PAGE)
  .sort((a, b) => b.clubs.length - a.clubs.length);

export const DIVISIONS_DU_SITE = PLAYABLE_DIVISIONS.map(({ label, tier }) => ({
  rang: tier,
  nom: label,
  slug: slug(label),
  clubs: CLUBS.filter((c) => c.rang === tier),
}));

/** « 3 clubs », « 1 club ». */
export const compter = (n: number, nom = "club") =>
  `${n} ${nom}${n > 1 ? "s" : ""}`;

/** Ce que ces clubs ont en commun, par division : « 2 en Top 14, 1 en Pro D2 et 14 en Fédérale 3 ». */
export function parDivision(clubs: readonly ClubDuSite[]): string {
  const parts = DIVISIONS_DU_SITE.flatMap(({ rang, nom }) => {
    const n = clubs.filter((c) => c.rang === rang).length;
    return n > 0 ? [`${n} en ${nom}`] : [];
  });
  return new Intl.ListFormat("fr", { type: "conjunction" }).format(parts);
}

const LONGUEUR_DESCRIPTION = 155;

/**
 * Description qui cite les clubs les plus haut classés, ceux que l'on cherche
 * par leur nom : autant qu'il en tient, trois au plus.
 */
export function decrire(clubs: readonly ClubDuSite[], suite: string): string {
  const phrase = (nombre: number) => {
    const cites = clubs.slice(0, nombre).map((c) => c.nom);
    const reste = clubs.length - cites.length;
    if (reste > 0) cites.push(reste > 1 ? `${reste} autres` : "un autre");
    return `${new Intl.ListFormat("fr", { type: "conjunction" }).format(cites)} : ${suite}`;
  };
  const essais = [3, 2, 1].map(phrase);
  return (
    essais.find((texte) => texte.length <= LONGUEUR_DESCRIPTION) ??
    (essais.at(-1) as string)
  );
}

/** Les lieux qui comptent le plus de clubs, à égalité s'il le faut. */
export function lesMieuxRepresentes(
  clubs: readonly ClubDuSite[],
  par: "region" | "departement",
): {
  readonly noms: string;
  readonly nombre: number;
  readonly plusieurs: boolean;
} {
  const comptes = new Map<string, number>();
  for (const club of clubs)
    comptes.set(club[par], (comptes.get(club[par]) ?? 0) + 1);
  const nombre = Math.max(...comptes.values());
  const premiers = [...comptes].filter(([, n]) => n === nombre);
  return {
    noms: new Intl.ListFormat("fr", { type: "conjunction" }).format(
      premiers.map(([nom]) => nom),
    ),
    nombre,
    plusieurs: premiers.length > 1,
  };
}
