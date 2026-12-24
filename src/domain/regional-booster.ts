import type { Rng } from "@/lib/rng";
import { BOOSTER_SIZE, drawBooster } from "./booster";
import type { Card } from "./card";
import { clubRegion, type Club } from "./club";
import { regionName, type RegionId } from "./geo";
import { InsufficientIngotsError, type Wallet } from "./wallet";

/**
 * Booster régional : 5 clubs différents, tous de la région choisie, avec les
 * probabilités de rareté d'un booster normal. Payé en lingots et ouvert tout
 * de suite (docs/economie.md, section 3.2 ter). Chaque joueur veut les clubs
 * de chez lui : c'est le booster qui rapproche de son club de cœur.
 */

/** Prix d'un booster régional, en lingots (un booster normal en coûte 100). */
export const REGIONAL_BOOSTER_PRICE = 150;

export interface RegionalChoice {
  readonly id: RegionId;
  readonly name: string;
  /** Clubs jouables de la région. */
  readonly clubs: number;
}

/**
 * Régions qui ont assez de clubs pour un booster de clubs tous différents,
 * des plus fournies aux moins fournies.
 */
export function regionalChoices(clubs: readonly Club[]): RegionalChoice[] {
  const counts = new Map<RegionId, number>();
  for (const club of clubs) {
    const region = clubRegion(club);
    counts.set(region, (counts.get(region) ?? 0) + 1);
  }
  return [...counts]
    .filter(([, count]) => count >= BOOSTER_SIZE)
    .map(([id, count]) => ({ id, name: regionName(id), clubs: count }))
    .sort((a, b) => b.clubs - a.clubs || a.name.localeCompare(b.name, "fr"));
}

/** La région n'a pas assez de clubs pour un booster régional. */
export class RegionUnavailableError extends Error {
  constructor() {
    super("Pas de booster régional pour cette région.");
    this.name = "RegionUnavailableError";
  }
}

/** Paie un booster régional et tire ses cartes. */
export function buyRegionalBooster(
  wallet: Wallet,
  clubs: readonly Club[],
  region: RegionId,
  rng: Rng,
): { readonly wallet: Wallet; readonly cards: Card[] } {
  const local = clubs.filter((club) => clubRegion(club) === region);
  if (local.length < BOOSTER_SIZE) throw new RegionUnavailableError();
  if (wallet.ingots < REGIONAL_BOOSTER_PRICE)
    throw new InsufficientIngotsError();
  return {
    wallet: { ...wallet, ingots: wallet.ingots - REGIONAL_BOOSTER_PRICE },
    cards: drawBooster(local, rng),
  };
}
