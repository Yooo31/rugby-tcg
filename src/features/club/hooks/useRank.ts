"use client";

import { useEffect, useState } from "react";
import { ownedClubIds } from "@/domain";
import type { ReadyGame } from "@/features/game";

/** Rang du joueur en France ; `null` s'il n'est pas encore classé. */
export type Rank = number | null | "loading" | "unavailable";

/** Demande le rang à chaque visite, et quand le nombre de clubs change. */
export function useRank({ loadLeaderboard, collection }: ReadyGame): Rank {
  const [rank, setRank] = useState<Rank>("loading");
  const clubs = ownedClubIds(collection).size;

  useEffect(() => {
    let isCurrent = true;
    const settle = (value: Rank) => {
      if (isCurrent) setRank(value);
    };
    loadLeaderboard(null).then(
      ({ me }) => settle(me?.rank ?? null),
      () => settle("unavailable"),
    );
    return () => {
      isCurrent = false;
    };
  }, [loadLeaderboard, clubs]);

  return rank;
}
