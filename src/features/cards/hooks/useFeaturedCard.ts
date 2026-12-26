"use client";

import { useCallback, useMemo } from "react";
import type { Card, Club, Collection, OwnedCard } from "@/domain";
import { writeDeviceValue } from "@/lib/device-storage";
import { featuredCard } from "../lib/featured-card";
import { playerKey, useDeviceValue } from "./useDeviceValue";

interface CardOwner {
  readonly username: string | null;
  readonly collection: Collection;
  readonly clubsById: ReadonlyMap<string, Club>;
}

export interface FeaturedCard {
  /** `null` : le joueur n'a encore aucune carte. */
  readonly card: OwnedCard | null;
  /** Accroche cette carte au casier ; le choix reste sur l'appareil. */
  readonly feature: (card: Card) => void;
}

/** Carte à la une du joueur : dans son casier, et son blason en haut de l'écran. */
export function useFeaturedCard({
  username,
  collection,
  clubsById,
}: CardOwner): FeaturedCard {
  const key = playerKey("featured-card", username);
  const saved = useDeviceValue(key);
  const card = useMemo(
    () => featuredCard(saved, collection, clubsById),
    [saved, collection, clubsById],
  );
  const feature = useCallback(
    ({ clubId, rarity }: Card) => {
      if (key) writeDeviceValue(key, JSON.stringify({ clubId, rarity }));
    },
    [key],
  );
  return { card, feature };
}
