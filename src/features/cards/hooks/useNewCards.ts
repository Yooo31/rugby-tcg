"use client";

import { useCallback, useEffect, useMemo } from "react";
import type { Collection, SpecialCollection } from "@/domain";
import { readDeviceValue, writeDeviceValue } from "@/lib/device-storage";
import { playerKey, useDeviceValue } from "./useDeviceValue";

interface Dated {
  /** Date ISO : l'ordre des textes est celui des dates. */
  readonly firstObtainedAt: string;
}

interface NewCards {
  /** Carte obtenue depuis la dernière visite du classeur. */
  readonly isNew: (card: Dated) => boolean;
  readonly count: number;
  /** Le joueur a vu ses cartes : plus aucune n'est nouvelle. */
  readonly markSeen: () => void;
}

/**
 * Cartes « Nouveau ». Le repère, gardé sur l'appareil, est la date de la
 * dernière carte vue : elle vient du serveur, l'horloge de l'appareil ne
 * compte pas. Sans repère (compte déjà rempli, nouvel appareil), tout est
 * réputé vu.
 */
export function useNewCards({
  username,
  collection,
  specialCards,
}: {
  readonly username: string | null;
  readonly collection: Collection;
  readonly specialCards: SpecialCollection;
}): NewCards {
  const key = playerKey("binder-seen", username);
  const seenUntil = useDeviceValue(key);
  const cards = useMemo<readonly Dated[]>(
    () => [...collection, ...specialCards],
    [collection, specialCards],
  );

  const markSeen = useCallback(() => {
    if (!key) return;
    const latest = cards.reduce(
      (last, { firstObtainedAt }) =>
        firstObtainedAt > last ? firstObtainedAt : last,
      "",
    );
    if (readDeviceValue(key) !== latest) writeDeviceValue(key, latest);
  }, [key, cards]);

  // Le repère se pose dès l'entrée dans le jeu, avant le premier booster.
  useEffect(() => {
    if (key && readDeviceValue(key) === null) markSeen();
  }, [key, markSeen]);

  return useMemo(() => {
    const isNew = ({ firstObtainedAt }: Dated) =>
      seenUntil !== null && firstObtainedAt > seenUntil;
    return { isNew, count: cards.filter(isNew).length, markSeen };
  }, [seenUntil, cards, markSeen]);
}
