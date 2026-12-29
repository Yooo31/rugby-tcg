/**
 * Questions de `/questions/`, par thème. Une seule source pour le texte affiché
 * et les données FAQ. Les chiffres viennent des règles du jeu : rien à recopier
 * quand elles changent. Quelle page répond à quelle question : docs/site.md.
 */
import {
  BOOSTER_OFFERS,
  BOOSTER_REFILL_MS,
  BOOSTER_SIZE,
  DUPLICATES_PER_BOOSTER,
  LOCAL_BOOSTER_PRICES,
  MAX_FREE_BOOSTERS,
  MINIMUM_AGE,
  RARITY_ODDS,
  type Rarity,
} from "@/domain";
import { CLUBS } from "./catalogue";
import { dateDeSortie, LANCEMENT } from "./etat";

interface Theme {
  readonly nom: string;
  readonly questions: readonly { readonly q: string; readonly r: string }[];
}

const HEURE_MS = 60 * 60 * 1000;
const heures = BOOSTER_REFILL_MS / HEURE_MS;
const chance = (rarete: Rarity) => `${Math.round(RARITY_ODDS[rarete] * 100)} %`;
/** Une phrase courte, pour la description de l’accueil. */
export const annonceDeSortie = dateDeSortie
  ? `Sortie le ${dateDeSortie}.`
  : LANCEMENT.etat === "ouvert"
    ? "Jouez maintenant."
    : "Bientôt disponible.";
const sortie =
  LANCEMENT.etat === "ouvert"
    ? "Le jeu est ouvert."
    : dateDeSortie
      ? `Le jeu sort le ${dateDeSortie}.`
      : "La date n’est pas encore fixée. Laissez votre e-mail sur l’accueil pour la recevoir.";

export const THEMES: readonly Theme[] = [
  {
    nom: "Jouer",
    questions: [
      {
        q: "Existe-t-il un TCG sur le rugby ?",
        r: "Oui : Rugby TCG, un jeu de cartes à collectionner (« trading card game », ou TCG) gratuit et en ligne, consacré aux clubs de rugby français. On ouvre des boosters et on complète sa collection : il n’y a ni deck à construire, ni duel.",
      },
      {
        q: "Rugby TCG est-il gratuit ?",
        r: "Oui, et toutes les cartes de clubs peuvent s’obtenir sans payer. Les achats sont facultatifs. Avant 18 ans, il faut l’accord de ses parents pour acheter.",
      },
      { q: "Quand le jeu sort-il ?", r: sortie },
      {
        q: "Où télécharger l’application ?",
        r: "Le jeu s’ouvre dans le navigateur de votre téléphone ou de votre ordinateur, et peut s’installer sur l’écran d’accueil. Il n’est ni sur l’App Store ni sur Google Play.",
      },
      {
        q: "Faut-il créer un compte ?",
        r: "Oui pour le jeu de cartes, afin de garder votre collection : il faut une adresse e-mail, un mot de passe et un pseudo. Les mini-jeux de ce site se jouent sans compte.",
      },
      {
        q: "À partir de quel âge peut-on jouer ?",
        r: `Il faut avoir au moins ${MINIMUM_AGE} ans pour jouer à Rugby TCG.`,
      },
      {
        q: "Peut-on affronter d’autres joueurs ?",
        r: "Non, il n’y a pas de match à jouer : le but est de collectionner. Un classement compare le nombre de clubs différents réunis par chacun.",
      },
    ],
  },
  {
    nom: "Cartes et boosters",
    questions: [
      {
        q: "Comment obtenir des boosters gratuits ?",
        r: `Un booster gratuit revient toutes les ${heures} heures, et vous pouvez en garder ${MAX_FREE_BOOSTERS} en réserve. Les missions et les albums terminés rapportent aussi des lingots : ${BOOSTER_OFFERS[0].price} lingots donnent un booster.`,
      },
      {
        q: "Quelles sont les chances d’obtenir une légendaire ?",
        r: `Dans un booster gratuit, chaque carte a ${chance("legendary")} de chances d’être légendaire, ${chance("epic")} épique, ${chance("rare")} rare et ${chance("common")} commune, quel que soit le club.`,
      },
      {
        q: "Une carte légendaire est-elle plus puissante ?",
        r: "Non. La rareté est tirée au sort et change seulement l’apparence de la carte. La puissance dépend de la division du club : un club de Fédérale 3 peut avoir une carte légendaire.",
      },
      {
        q: "Comment trouver la carte de mon club ?",
        r: `Un booster gratuit peut contenir n’importe quel club du jeu. Pour viser plus près, un booster de votre région coûte ${LOCAL_BOOSTER_PRICES.region} lingots, et un booster de votre département ${LOCAL_BOOSTER_PRICES.department}, si le territoire compte au moins ${BOOSTER_SIZE} clubs.`,
      },
      {
        q: "Que faire de mes cartes en double ?",
        r: `${DUPLICATES_PER_BOOSTER} doublons s’échangent contre un booster, et vous gardez toujours un exemplaire de chaque carte. L’échange de cartes entre joueurs n’existe pas.`,
      },
      {
        q: "Les cartes sont-elles en papier ou des NFT ?",
        r: "Ni l’un ni l’autre. Les cartes de Rugby TCG existent seulement dans le jeu et n’ont aucune valeur en argent.",
      },
    ],
  },
  {
    nom: "Clubs",
    questions: [
      {
        q: "Quels clubs trouve-t-on dans le jeu ?",
        r: `Les ${CLUBS.length} clubs des divisions seniors masculines, du Top 14 à la Fédérale 3. Les clubs régionaux, les féminines et les jeunes n’y sont pas encore.`,
      },
      {
        q: "Y a-t-il des cartes de joueurs ?",
        r: "Non, une carte représente un club, jamais un joueur. Seule exception aux clubs : une carte spéciale de l’équipe de France, très rare.",
      },
      {
        q: "Pourquoi le blason de mon club n’est-il pas son vrai logo ?",
        r: "Un logo appartient au club, et nous ne l’utilisons pas sans son accord. Un dirigeant peut nous écrire depuis l’espace clubs.",
      },
      {
        q: "Le jeu est-il lié à la FFR, à la LNR ou aux clubs ?",
        r: "Non, Rugby TCG est un jeu indépendant. Les noms des clubs servent seulement à les désigner.",
      },
    ],
  },
];
