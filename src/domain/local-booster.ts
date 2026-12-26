import { z } from "zod";
import type { Rng } from "@/lib/rng";
import { BOOSTER_SIZE, drawBooster } from "./booster";
import type { Card } from "./card";
import { clubRegion, type Club } from "./club";
import {
  departmentCodeSchema,
  departmentName,
  regionIdSchema,
  regionName,
} from "./geo";
import { InsufficientIngotsError, type Wallet } from "./wallet";

/**
 * Booster local : 5 clubs différents, tous d'une même région ou d'un même
 * département choisi par le joueur, avec les probabilités de rareté d'un
 * booster normal. Payé en lingots et ouvert tout de suite (docs/economie.md,
 * section 3.2 ter). Chaque joueur veut les clubs de chez lui : c'est le
 * booster qui rapproche de son club de cœur.
 */

/** Le territoire d'un booster local : une région ou un département. */
export const localAreaSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("region"), id: regionIdSchema }),
  z.object({ kind: z.literal("department"), id: departmentCodeSchema }),
]);
export type LocalArea = z.infer<typeof localAreaSchema>;
export type LocalAreaKind = LocalArea["kind"];

/**
 * Prix d'un booster local, en lingots (un booster normal en coûte 100). Le
 * département, plus ciblé, coûte plus cher que la région.
 */
export const LOCAL_BOOSTER_PRICES: Readonly<Record<LocalAreaKind, number>> = {
  region: 150,
  department: 200,
};

interface LocalChoice {
  readonly area: LocalArea;
  readonly name: string;
  /** Clubs jouables du territoire. */
  readonly clubs: number;
}

function isInArea(club: Club, area: LocalArea): boolean {
  return area.kind === "region"
    ? clubRegion(club) === area.id
    : club.department === area.id;
}

function areaOf(club: Club, kind: LocalAreaKind): LocalArea {
  return kind === "region"
    ? { kind, id: clubRegion(club) }
    : { kind, id: club.department };
}

/** Nom du territoire, pour le joueur. */
export function areaName(area: LocalArea): string {
  return area.kind === "region" ? regionName(area.id) : departmentName(area.id);
}

/**
 * Territoires qui ont assez de clubs pour un booster de clubs tous
 * différents, des plus fournis aux moins fournis.
 */
export function localChoices(
  clubs: readonly Club[],
  kind: LocalAreaKind,
): LocalChoice[] {
  const counts = new Map<string, { area: LocalArea; clubs: number }>();
  for (const club of clubs) {
    const area = areaOf(club, kind);
    const entry = counts.get(area.id) ?? { area, clubs: 0 };
    counts.set(area.id, { area, clubs: entry.clubs + 1 });
  }
  return [...counts.values()]
    .filter(({ clubs: count }) => count >= BOOSTER_SIZE)
    .map(({ area, clubs: count }) => ({
      area,
      name: areaName(area),
      clubs: count,
    }))
    .sort((a, b) => b.clubs - a.clubs || a.name.localeCompare(b.name, "fr"));
}

/** Le territoire n'a pas assez de clubs pour un booster local. */
export class LocalAreaUnavailableError extends Error {
  constructor() {
    super("Pas de booster local pour ce territoire.");
    this.name = "LocalAreaUnavailableError";
  }
}

/** Paie un booster local et tire ses cartes. */
export function buyLocalBooster(
  wallet: Wallet,
  clubs: readonly Club[],
  area: LocalArea,
  rng: Rng,
): { readonly wallet: Wallet; readonly cards: Card[] } {
  const local = clubs.filter((club) => isInArea(club, area));
  if (local.length < BOOSTER_SIZE) throw new LocalAreaUnavailableError();
  const price = LOCAL_BOOSTER_PRICES[area.kind];
  if (wallet.ingots < price) throw new InsufficientIngotsError();
  return {
    wallet: { ...wallet, ingots: wallet.ingots - price },
    cards: drawBooster(local, rng),
  };
}
