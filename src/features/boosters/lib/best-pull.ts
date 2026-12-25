import {
  rarityLabel,
  rarityRank,
  type PulledCard,
  type PulledSpecialCard,
  type Rarity,
} from "@/domain";

/** Ce que la lumière du sachet annonce : une rareté, ou la carte spéciale. */
type BestPull = Rarity | "special";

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

interface PullEffect {
  /** Token de couleur de la lumière (`globals.css`). */
  readonly colorToken: string;
  /** Pause avant la sortie des cartes, en millisecondes. */
  readonly suspense: number;
  /** Vibration du téléphone : alternance vibration / pause, en millisecondes. */
  readonly vibration: readonly number[];
}

export const PULL_EFFECTS: Readonly<Record<BestPull, PullEffect>> = {
  common: {
    colorToken: "--color-rarity-common",
    suspense: 150,
    vibration: [30],
  },
  rare: { colorToken: "--color-rarity-rare", suspense: 150, vibration: [40] },
  epic: {
    colorToken: "--color-rarity-epic",
    suspense: 300,
    vibration: [40, 40, 60],
  },
  legendary: {
    colorToken: "--color-rarity-legendary",
    suspense: 550,
    vibration: [60, 50, 60, 50, 160],
  },
  special: {
    colorToken: "--color-gold",
    suspense: 700,
    vibration: [60, 50, 60, 50, 240],
  },
};
