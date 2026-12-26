import { BOOSTER_OFFERS } from "@/domain";

/** Échange proposé réserve vide : un booster, contre des lingots gagnés. */
export const SINGLE_BOOSTER = BOOSTER_OFFERS[0];

/** Ce que propose le bouton du booster général. */
type ReserveStep = "open" | "rewards" | "exchange" | "missions";

/**
 * Le prochain geste du joueur, toujours du gratuit vers le payant : ouvrir,
 * prendre ce qu'il a gagné, échanger ses lingots, sinon en gagner. Jamais la
 * boutique : elle s'ouvre par la barre du haut, à la demande du joueur.
 */
export function reserveStep({
  boosters,
  rewards,
  ingots,
}: {
  readonly boosters: number;
  /** Récompenses qui n'attendent qu'un geste. */
  readonly rewards: number;
  readonly ingots: number;
}): ReserveStep {
  if (boosters > 0) return "open";
  if (rewards > 0) return "rewards";
  return ingots >= SINGLE_BOOSTER.price ? "exchange" : "missions";
}
