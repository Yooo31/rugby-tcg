"use client";

import { useState } from "react";
import type { Album, PulledCard } from "@/domain";
import type { ReadyGame } from "@/features/game";
import { finishedAlbums, isClaimable } from "../lib/celebrations";

/**
 * File des albums à fêter. Une récompense prise, ici ou ailleurs, en sort
 * d'elle-même : on ne fête jamais deux fois.
 */
export function useFeasts(
  game: ReadyGame,
  /** Un rangement, une fiche ou un panneau occupe l'écran : la fête attend. */
  isWaiting: boolean,
) {
  const [queue, setQueue] = useState<readonly Album[]>([]);
  const [next = null, ...others] = isWaiting
    ? []
    : queue.filter((album) => isClaimable(album, game));

  return {
    next,
    /** Région à cadrer ; `null` : l'album n'en a pas une seule. */
    region: next?.rule.type === "region" ? next.rule.region : null,
    isLast: others.length === 0,
    /** Ces cartes sont à leur place : ce qu'elles terminent se fête. */
    prepare: (cards: readonly PulledCard[]) =>
      setQueue((last) => [...last, ...finishedAlbums(cards, game)]),
    /** Fermée sans prendre : la récompense reste dans Récompenses. */
    dismiss: ({ id }: Album) =>
      setQueue((last) => last.filter((album) => album.id !== id)),
  };
}
