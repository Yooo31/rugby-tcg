import {
  RewardNotClaimableError,
  type PendingReward,
  type Reward,
} from "@/domain";

interface ClaimAllResult {
  /** Ce que le joueur a vraiment obtenu. */
  readonly total: Reward;
  readonly claimed: number;
  /** Premier refus rencontré ; `null` si tout est pris. */
  readonly refusal: unknown;
}

/**
 * Récupère toutes les récompenses, l'une après l'autre. `claim` renvoie la
 * liste à jour : une mission récupérée peut débloquer un palier de saison, pris
 * dans la foulée. Une récompense devenue indisponible est passée ; toute autre
 * erreur (débit limité, réseau) arrête la série, les suivantes échoueraient.
 */
export async function claimAll(
  initial: readonly PendingReward[],
  claim: (reward: PendingReward) => Promise<readonly PendingReward[]>,
): Promise<ClaimAllResult> {
  const tried = new Set<string>();
  let waiting = initial;
  let total: Reward = { ingots: 0, boosters: 0 };
  let claimed = 0;
  let refusal: unknown = null;

  for (;;) {
    const next = waiting.find(({ key }) => !tried.has(key));
    if (!next) break;
    tried.add(next.key);
    try {
      waiting = await claim(next);
      claimed += 1;
      total = {
        ingots: total.ingots + next.reward.ingots,
        boosters: total.boosters + next.reward.boosters,
      };
    } catch (error) {
      refusal ??= error;
      if (!(error instanceof RewardNotClaimableError)) break;
    }
  }
  return { total, claimed, refusal };
}
