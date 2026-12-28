import {
  BOOSTER_REFILL_MS,
  BOOSTER_SIZE,
  DUPLICATES_PER_BOOSTER,
  INGOT_PACKS,
  SEASON_PASS_PRICE_CENTS,
  VIP_OFFERS,
  WELCOME_OFFER,
} from "@/domain";
import { formatEuros } from "@/lib/money";
import { CLUBS } from "./catalogue";
import { LANCEMENT } from "./etat";
import { publiable, type JeuCite, type Source } from "./publication";

const HEURE_MS = 60 * 60 * 1000;

/** Lignes du tableau : des caractéristiques vérifiables, jamais un avis. */
export const CRITERES = [
  { id: "sport", nom: "Sport et clubs" },
  { id: "prix", nom: "Prix" },
  { id: "plateforme", nom: "Plateforme" },
  { id: "obtention", nom: "Obtenir des cartes" },
  { id: "echange", nom: "Échange ou revente" },
] as const;
type Critere = (typeof CRITERES)[number]["id"];

/** Une information et les pages qui la portent (rang dans `sources`). */
interface Fait {
  readonly texte: string;
  readonly sources: readonly [number, ...number[]];
}

export interface Alternative extends JeuCite {
  readonly faits: Readonly<Record<Critere, Fait>>;
  /** Le cas où l'autre choix convient mieux que Rugby TCG. */
  readonly convientMieux: Fait;
  readonly sources: readonly [Source, ...Source[]];
}

const prixDuJeu = [
  ...INGOT_PACKS,
  ...VIP_OFFERS,
  WELCOME_OFFER,
  { priceCents: SEASON_PASS_PRICE_CENTS },
].map(({ priceCents }) => priceCents);

/** Notre colonne se lit dans les règles du jeu : elle ne peut pas les contredire. */
export const RUGBY_TCG: Readonly<Record<Critere, string>> = {
  sport: `Rugby : ${CLUBS.length} clubs français, du Top 14 à la Fédérale 3. Des cartes de clubs, pas de joueurs.`,
  prix: `Gratuit. Achats facultatifs de ${formatEuros(Math.min(...prixDuJeu))} à ${formatEuros(Math.max(...prixDuJeu))}.`,
  plateforme: "Navigateur du téléphone ou de l’ordinateur.",
  obtention: `Un booster gratuit de ${BOOSTER_SIZE} cartes toutes les ${BOOSTER_REFILL_MS / HEURE_MS} heures, d’autres à gagner ou à acheter.`,
  echange: `Ni échange entre joueurs, ni revente. ${DUPLICATES_PER_BOOSTER} doublons donnent un booster.`,
};

export const ALTERNATIVES: readonly Alternative[] = [
  {
    // La page d'accueil annonce la place de marché pour un « 7 avril » sans
    // année : vérifier qu'elle est bien ouverte avant de publier.
    nom: "OVAL3",
    faits: {
      sport: {
        texte:
          "Rugby : Top 14, Pro D2 et Major League Rugby, 43 clubs annoncés. Des cartes de joueurs.",
        sources: [0, 1],
      },
      prix: {
        texte:
          "Gratuit avec les cartes communes. Prix des autres cartes : non précisé.",
        sources: [0],
      },
      plateforme: {
        texte: "Navigateur. Aucune application citée.",
        sources: [0],
      },
      obtention: { texte: "Achat, échange et récompenses.", sources: [0] },
      echange: {
        texte: "Achat, vente et échange annoncés sur sa place de marché.",
        sources: [0],
      },
    },
    convientMieux: {
      texte:
        "Vous voulez des cartes de joueurs sous licence officielle, que l’on peut vendre ou échanger.",
      sources: [0, 1],
    },
    sources: [
      {
        nom: "Site d’OVAL3",
        url: "https://oval3.game/",
        consulteLe: "2026-12-28",
      },
      {
        nom: "Règles d’OVAL3, licences et partenariats",
        url: "https://bamg-sports.gitbook.io/oval3-game-rules/oval3-game-rules-fr/overview/licences-et-partenariats",
        consulteLe: "2026-10-29",
      },
    ],
    essaye: false,
  },
  {
    nom: "Panini Rugby Top 14",
    faits: {
      sport: { texte: "Rugby : les 14 clubs du Top 14.", sources: [0] },
      prix: {
        texte: "4,95 € l’album avec 20 stickers, chez Smyths Toys.",
        sources: [0],
      },
      plateforme: { texte: "Album et stickers en papier.", sources: [0] },
      obtention: {
        texte: "En achetant des pochettes. 352 stickers dans la collection.",
        sources: [0],
      },
      echange: {
        texte: "Stickers en papier, aucune règle d’échange indiquée.",
        sources: [0],
      },
    },
    convientMieux: {
      texte: "Vous préférez des stickers en papier à ranger dans un album.",
      sources: [0],
    },
    sources: [
      {
        nom: "Fiche du produit chez Smyths Toys",
        url: "https://www.smythstoys.com/fr/fr-fr/jouets/jeux-de-societe-et-puzzles/cartes-a-collectionner/cartes-panini/panini-rugby-top-14-album-et-4-pochettes/p/267558",
        consulteLe: "2026-12-28",
      },
    ],
    essaye: false,
  },
  {
    nom: "Sorare",
    faits: {
      sport: {
        texte:
          "Football, basket (NBA) et baseball (MLB) : plus de 300 équipes sous licence, dont la Ligue 1. Aucun rugby cité.",
        sources: [0, 1],
      },
      prix: {
        texte: "Gratuit, avec achats intégrés de 0,99 € à 19,99 €.",
        sources: [0],
      },
      plateforme: {
        texte:
          "Navigateur et iPhone (iOS 18 ou plus). Android : non précisé sur ces pages.",
        sources: [0, 1],
      },
      obtention: {
        texte: "En ouvrant des packs. Certaines cartes s’achètent.",
        sources: [0],
      },
      echange: {
        texte: "Revente entre joueurs, au prix choisi par le vendeur.",
        sources: [1],
      },
    },
    convientMieux: {
      texte:
        "Vous suivez le football, la NBA ou la MLB, et voulez que les performances réelles des joueurs comptent.",
      sources: [0, 1],
    },
    sources: [
      {
        nom: "Fiche App Store de Sorare",
        url: "https://apps.apple.com/FR/app/id1591453776",
        consulteLe: "2026-12-16",
      },
      {
        nom: "Aide de Sorare",
        url: "https://sorare.com/help/a/4403692668305/how-do-i-sell-a-sorare-card",
        consulteLe: "2026-12-28",
      },
    ],
    essaye: false,
  },
];

export const ADRESSE_COMPARAISON = "/jeux-de-cartes-de-sport/";

/** Tout lien vers la page passe par ce drapeau : elle peut ne pas exister. */
export const COMPARAISON_PUBLIEE = publiable(ALTERNATIVES, LANCEMENT.etat);
