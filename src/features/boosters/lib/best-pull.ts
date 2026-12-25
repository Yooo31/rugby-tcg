import {
  rarityLabel,
  rarityRank,
  type PulledCard,
  type PulledSpecialCard,
  type Rarity,
} from "@/domain";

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
    halo: 0.3,
    rays: 0,
    sparks: 0,
    isCharged: false,
  },
  rare: {
    colorToken: "--color-rarity-rare",
    suspense: 150,
    vibration: [40],
    halo: 0.6,
    rays: 0,
    sparks: 24,
    isCharged: false,
  },
  epic: {
    colorToken: "--color-rarity-epic",
    suspense: 300,
    vibration: [40, 40, 60],
    halo: 0.85,
    rays: 0.5,
    sparks: 60,
    isCharged: false,
  },
  legendary: {
    colorToken: "--color-rarity-legendary",
    suspense: 550,
    vibration: [60, 50, 60, 50, 160],
    halo: 1,
    rays: 1,
    sparks: 150,
    isCharged: true,
  },
  special: {
    colorToken: "--color-gold",
    suspense: 700,
    vibration: [60, 50, 60, 50, 240],
    halo: 1,
    rays: 1,
    sparks: 200,
    isCharged: true,
  },
};
