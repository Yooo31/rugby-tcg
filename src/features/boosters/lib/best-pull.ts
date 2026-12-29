import {
  rarityLabel,
  rarityRank,
  type PulledCard,
  type PulledSpecialCard,
  type Rarity,
} from "@/domain";
import type { SoundName } from "@/lib/sounds";

/** Ce que la lumière du sachet annonce : une rareté, ou la carte spéciale. */
export type BestPull = Rarity | "special";

interface Pull {
  readonly cards: readonly PulledCard[];
  readonly special?: PulledSpecialCard | null;
}

export function bestPull({ cards, special }: Pull): BestPull {
  if (special) return "special";
  return cards.reduce<Rarity>(
    (best, { rarity }) =>
      rarityRank(rarity) > rarityRank(best) ? rarity : best,
    "common",
  );
}

export function bestPullLabel(best: BestPull): string {
  return best === "special"
    ? "Carte spéciale"
    : `Meilleure carte : ${rarityLabel(best).toLowerCase()}`;
}

/**
 * Cartes dans l'ordre de la révélation : la plus rare en dernier. À rareté
 * égale, l'ordre du tirage est gardé.
 */
export function rarestLast<T extends { readonly rarity: Rarity }>(
  cards: readonly T[],
): T[] {
  return cards.toSorted((a, b) => rarityRank(a.rarity) - rarityRank(b.rarity));
}

interface PullEffect {
  /** Token de couleur de la lumière (`globals.css`). */
  readonly colorToken: string;
  /** Pause avant la sortie des cartes, en millisecondes. */
  readonly suspense: number;
  /** Vibration du téléphone : alternance vibration / pause, en millisecondes. */
  readonly vibration: readonly number[];
  /** Son quand la face apparaît ; une commune n'a que le bruit du carton. */
  readonly sound: SoundName | null;
  /** Révélation de la carte : force du halo, des rayons (0 à 1) et des éclats. */
  readonly halo: number;
  readonly rays: number;
  readonly sparks: number;
  /** La carte tremble avant de se retourner. */
  readonly isCharged: boolean;
}

export const PULL_EFFECTS: Readonly<Record<BestPull, PullEffect>> = {
  common: {
    colorToken: "--color-rarity-common",
    suspense: 150,
    vibration: [30],
    sound: null,
    halo: 0.3,
    rays: 0,
    sparks: 0,
    isCharged: false,
  },
  rare: {
    colorToken: "--color-rarity-rare",
    suspense: 150,
    vibration: [40],
    sound: "rare",
    halo: 0.6,
    rays: 0,
    sparks: 24,
    isCharged: false,
  },
  epic: {
    colorToken: "--color-rarity-epic",
    suspense: 300,
    vibration: [40, 40, 60],
    sound: "epic",
    halo: 0.85,
    rays: 0.5,
    sparks: 60,
    isCharged: false,
  },
  legendary: {
    colorToken: "--color-rarity-legendary",
    suspense: 550,
    vibration: [60, 50, 60, 50, 160],
    sound: "legendary",
    halo: 1,
    rays: 1,
    sparks: 150,
    isCharged: true,
  },
  special: {
    colorToken: "--color-gold",
    suspense: 700,
    vibration: [60, 50, 60, 50, 240],
    sound: "special",
    halo: 1,
    rays: 1,
    sparks: 200,
    isCharged: true,
  },
};

/** Sons d'une ouverture, et de l'album qu'elle peut compléter. */
export const OPENING_SOUNDS: readonly SoundName[] = [
  "tear",
  "card",
  ...Object.values(PULL_EFFECTS).flatMap(({ sound }) => sound ?? []),
  "album",
];
