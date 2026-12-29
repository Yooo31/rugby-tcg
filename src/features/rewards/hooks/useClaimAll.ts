"use client";

import { useState } from "react";
import { gainText } from "@/components/ui/reward";
import { useToast } from "@/components/ui/toast";
import { pendingRewards, type PendingReward } from "@/domain";
import { gameErrorMessage, type ReadyGame } from "@/features/game";
import { playSound, prepareSounds } from "@/lib/sounds";
import { claimAll } from "../lib/claim-all";

/** « Tout récupérer » : enchaîne les récompenses, annonce le total, explique un refus. */
export function useClaimAll(
  game: ReadyGame,
  /** Récompenses concernées par le panneau. */
  concerns: (reward: PendingReward) => boolean,
) {
  const toast = useToast();
  const [refusal, setRefusal] = useState<string | null>(null);

  const run = async () => {
    setRefusal(null);
    prepareSounds("reward");
    const result = await claimAll(
      pendingRewards(game, game).filter(concerns),
      async ({ source }) =>
        pendingRewards(await game.claimReward(source), game).filter(concerns),
    );
    const gain =
      result.claimed > 0 ? `Récupéré : ${gainText(result.total)}` : null;
    if (gain) playSound("reward");
    if (result.refusal === null) {
      if (gain) toast.confirm(gain);
      return;
    }
    setRefusal(
      [
        gain,
        "Une récompense n'a pas pu être prise",
        gameErrorMessage(result.refusal),
      ]
        .filter((part) => part !== null)
        .join(". "),
    );
    // L'état affiché était périmé : on le relit, sans gêner s'il ne répond pas.
    await game.refresh().catch(() => undefined);
  };

  return { run, refusal };
}
