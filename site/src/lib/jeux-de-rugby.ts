import { LANCEMENT } from "./etat";
import { publiable, type JeuCite, type Source } from "./publication";

export interface JeuDeRugby extends JeuCite {
  readonly editeur: string;
  readonly type: string;
  readonly plateformes: string;
  readonly prix: string;
  readonly pourQui: string;
  readonly limite: string;
  readonly sources: readonly [Source, ...Source[]];
}

/**
 * Jeux des autres éditeurs. Chaque fait vient de la page citée ; ce qu'elle ne
 * dit pas s'écrit « non précisé ». Par ordre alphabétique : pas de classement.
 */
export const JEUX_DE_RUGBY: readonly JeuDeRugby[] = [
  {
    nom: "Blackout Rugby",
    editeur: "Blackout Sports Limited",
    type: "Gestion d’équipe",
    plateformes:
      "iPhone et iPad (iOS 15 ou plus). Android : non précisé sur cette fiche.",
    prix: "Gratuit, avec achats intégrés, abonnement et publicité.",
    pourQui:
      "Vous aimez régler la tactique, puis regarder le match en 2D ou en 3D.",
    limite: "La fiche n’indique que l’anglais comme langue.",
    sources: [
      {
        nom: "Fiche App Store de Blackout Rugby",
        url: "https://apps.apple.com/app/id1539351070",
        consulteLe: "2026-11-26",
      },
    ],
    essaye: false,
  },
  {
    nom: "La Grande Mêlée",
    editeur: "Midi Olympique",
    type: "Championnat virtuel : vous composez un effectif de joueurs du Top 14",
    plateformes:
      "iPhone et iPad (iOS 16.4 ou plus). Android : non précisé sur cette fiche.",
    prix: "Gratuit, avec achats intégrés de 0,99 € à 9,99 €.",
    pourQui: "Vous suivez le Top 14 et ses joueurs.",
    limite: "La fiche ne cite aucune autre division que le Top 14.",
    sources: [
      {
        nom: "Fiche App Store de La Grande Mêlée",
        url: "https://apps.apple.com/FR/app/id1496607805",
        consulteLe: "2026-11-08",
      },
    ],
    essaye: false,
  },
  {
    nom: "MINI Rugby",
    editeur: "Matt McCrum",
    type: "Arcade",
    plateformes:
      "iPhone et iPad (iOS 15 ou plus). Android : non précisé sur cette fiche.",
    prix: "Gratuit, avec achats intégrés et publicité.",
    pourQui:
      "Vous cherchez de l’arcade, avec des saisons, des tournois mensuels et un mode à plusieurs en local.",
    limite:
      "Des équipes nationales, aucun club cité. La fiche n’indique que l’anglais comme langue.",
    sources: [
      {
        nom: "Fiche App Store de MINI Rugby",
        url: "https://apps.apple.com/app/id6743035795",
        consulteLe: "2026-12-27",
      },
    ],
    essaye: false,
  },
  {
    nom: "Rugby Manager",
    editeur: "Sweet Nitro",
    type: "Gestion d’équipe",
    plateformes:
      "iPhone et iPad (iOS 13 ou plus). Android : non précisé sur cette fiche.",
    prix: "Gratuit, avec publicité et achats intégrés de 5,99 € à 99,99 €.",
    pourQui:
      "Vous voulez gérer une équipe en français, avec des tournois entre amis ou en guilde.",
    limite: "La fiche ne précise pas quels clubs réels sont présents.",
    sources: [
      {
        nom: "Fiche App Store de Rugby Manager",
        url: "https://apps.apple.com/FR/app/id1024979276",
        consulteLe: "2026-11-17",
      },
    ],
    essaye: false,
  },
  {
    nom: "Rugby Nations 26",
    editeur: "Distinctive Games",
    type: "Simulation de rugby à XV",
    plateformes:
      "iPhone et iPad (iOS 13 ou plus). Android : non précisé sur cette fiche.",
    prix: "Gratuit, avec publicité et achats intégrés.",
    pourQui:
      "Vous voulez disputer une Coupe du monde ou un tournoi des Six Nations, chez les hommes ou les femmes.",
    limite:
      "La fiche signale des coffres au contenu aléatoire, et ne cite aucun club français.",
    sources: [
      {
        nom: "Fiche App Store de Rugby Nations 26",
        url: "https://apps.apple.com/app/id6745006677",
        consulteLe: "2026-11-17",
      },
    ],
    essaye: false,
  },
];

export const ADRESSE_JEUX_DE_RUGBY = "/jeux-de-rugby/";

/** Tout lien vers la page passe par ce drapeau : elle peut ne pas exister. */
export const JEUX_DE_RUGBY_PUBLIES = publiable(JEUX_DE_RUGBY, LANCEMENT.etat);
