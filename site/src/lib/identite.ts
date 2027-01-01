/**
 * Qui est « Rugby TCG » : seule source du nom et des présentations. Google et
 * les IA recoupent le site, les réseaux et le dépôt ; un texte qui varie d'un
 * endroit à l'autre les fait douter. La fiche à recopier est dans
 * `docs/site.md`, un test vérifie qu'elle dit la même chose.
 */
import { ADRESSE } from "./adresse";

export const NOM = "Rugby TCG";

/** Assez courte pour tenir dans la bio de tous les réseaux. */
export const PHRASE =
  "Le jeu de cartes à collectionner gratuit sur les clubs de rugby français.";

/** Sans nombre de clubs ni date : recopiée ailleurs, elle doit rester vraie d'une saison à l'autre. */
export const DESCRIPTION_LONGUE =
  "Rugby TCG est un jeu de cartes à collectionner gratuit sur les clubs de rugby français, du Top 14 à la Fédérale 3. Vous ouvrez des boosters, vous collectionnez les cartes des clubs et vous complétez la France région par région. Le jeu s’ouvre dans le navigateur, sur téléphone comme sur ordinateur, et les achats y sont facultatifs. C’est un jeu indépendant, sans lien avec la FFR, la LNR ni les clubs.";

/** Profils officiels, adresse complète : pied de page et `sameAs`. Un compte n'entre ici qu'une fois créé. */
export const COMPTES_OFFICIELS: readonly { nom: string; adresse: string }[] = [
  { nom: "Instagram", adresse: "https://www.instagram.com/rugbytcg/" },
  { nom: "TikTok", adresse: "https://www.tiktok.com/@rugby.tcg" },
  { nom: "YouTube", adresse: "https://www.youtube.com/@RugbyTCG" },
];

/** Le logo, généré par `pnpm icons`. */
const LOGO = "/favicon.svg";

const ID_ORGANISATION = `${ADRESSE}/#organisation`;

/** À poser en `publisher` : renvoie à l'`Organization` déclarée sur la même page. */
export const PUBLIE_PAR = { "@id": ID_ORGANISATION };

export function organisation(comptes = COMPTES_OFFICIELS) {
  return {
    "@type": "Organization",
    "@id": ID_ORGANISATION,
    name: NOM,
    url: `${ADRESSE}/`,
    description: PHRASE,
    logo: `${ADRESSE}${LOGO}`,
    // Une liste vide serait une donnée fausse : la propriété disparaît.
    ...(comptes.length > 0 && {
      sameAs: comptes.map(({ adresse }) => adresse),
    }),
  };
}
