"use client";

import { useMemo, useState } from "react";
import {
  clubRegion,
  ownedClubIds,
  regionName,
  type PulledCard,
} from "@/domain";
import { useStoredCards } from "@/features/boosters";
import type { ReadyGame } from "@/features/game";

/**
 * Rangement des cartes qui arrivent d'une ouverture, une fois chacune.
 */
export function useStoring(game: ReadyGame) {
  const { collection } = game;
  const { cards, isOpening, clear } = useStoredCards();
  /** Cartes déjà posées sur leur région. */
  const [landed, setLanded] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const isStoring = cards.length > 0;

  // Le compteur d'une région monte quand sa carte se pose, pas avant.
  const owned = useMemo(() => {
    const awaited = new Set(
      cards
        .slice(landed)
        .filter(({ isNewClub }) => isNewClub)
        .map(({ clubId }) => clubId),
    );
    return new Set(
      [...ownedClubIds(collection)].filter((id) => !awaited.has(id)),
    );
  }, [collection, cards, landed]);

  return {
    cards,
    isStoring,
    /** Un booster s'ouvre par-dessus l'écran. */
    isOpening,
    /** Clubs que la carte de France compte à cet instant. */
    owned,
    announcement,
    land: () => setLanded((count) => count + 1),
    /** Termine le rangement, cartes encore en vol comprises. */
    finish: () => {
      setAnnouncement(storedText(cards, game));
      setLanded(0);
      clear();
    },
  };
}

/** Ce qu'un lecteur d'écran entend, sans voir les cartes voler. */
function storedText(
  cards: readonly PulledCard[],
  { clubsById }: ReadyGame,
): string {
  const names = cards.flatMap(({ clubId }) => {
    const club = clubsById.get(clubId);
    return club ? [regionName(clubRegion(club))] : [];
  });
  return `${cards.length} cartes rangées : ${[...new Set(names)].join(", ")}.`;
}
