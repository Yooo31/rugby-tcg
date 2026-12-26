import { rarityRank } from "./card";
import { duplicateCount, type Collection, type OwnedCard } from "./collection";
import type { Reward } from "./reward";
import { grantReward, type Wallet } from "./wallet";

/** Doublons qu'il faut recycler pour recevoir un booster bonus. */
export const DUPLICATES_PER_BOOSTER = 20;

/** Ce que rapporte un recyclage. */
export const RECYCLING_REWARD: Reward = { ingots: 0, boosters: 1 };

interface Recycling {
  readonly collection: Collection;
  readonly wallet: Wallet;
}

/** Les plus communs d'abord ; à rareté égale, par club, pour un ordre stable. */
function byRecyclingOrder(a: OwnedCard, b: OwnedCard): number {
  return (
    rarityRank(a.rarity) - rarityRank(b.rarity) ||
    (a.clubId < b.clubId ? -1 : 1)
  );
}

/**
 * Échange `DUPLICATES_PER_BOOSTER` doublons contre un booster bonus. Il reste
 * toujours un exemplaire de chaque carte : ni les albums ni le classement ne
 * bougent. Lève `NotEnoughDuplicatesError` s'il manque des doublons.
 */
export function recycleDuplicates(
  collection: Collection,
  wallet: Wallet,
): Recycling {
  if (duplicateCount(collection) < DUPLICATES_PER_BOOSTER)
    throw new NotEnoughDuplicatesError();

  let remaining = DUPLICATES_PER_BOOSTER;
  const reduced = new Map<OwnedCard, OwnedCard>();
  for (const card of collection.toSorted(byRecyclingOrder)) {
    const taken = Math.min(card.count - 1, remaining);
    if (taken === 0) continue;
    remaining -= taken;
    reduced.set(card, { ...card, count: card.count - taken });
  }
  return {
    // L'ordre de la collection ne change pas.
    collection: collection.map((card) => reduced.get(card) ?? card),
    wallet: grantReward(wallet, RECYCLING_REWARD),
  };
}

export class NotEnoughDuplicatesError extends Error {
  constructor() {
    super("Pas assez de doublons.");
    this.name = "NotEnoughDuplicatesError";
  }
}
