"use client";

import { useMemo, useState } from "react";
import { PaperSheet } from "@/components/ui/paper-sheet";
import {
  albumClubs,
  clubRegion,
  departmentName,
  getDivision,
  holdingsByClub,
  regionName,
  type Club,
} from "@/domain";
import {
  CardDialog,
  CardSlot,
  ClubCard,
  type CardDialogSelection,
} from "@/features/cards";
import type { ReadyGame } from "@/features/game";
import { cn } from "@/lib/utils";
import styles from "./Tour.module.css";

/**
 * Largeur d'une carte : elle suit la hauteur de l'écran-scène, pour que la
 * fiche tienne entière sur un petit téléphone. La rangée vide garde la même
 * hauteur : la fiche ne saute pas d'une vue à l'autre.
 */
const CARD_SIZE = "[--card:clamp(4.5rem,16cqh,6rem)]";
const ROW_HEIGHT = "min-h-[calc(var(--card)*1.4+1rem)]";

/** Emplacement vide posé sur le papier, où ses gris pâles ne se liraient pas. */
const ON_PAPER =
  "bg-paper-tile border-paper-line rounded-lg border border-dashed [--color-chalk-muted:var(--color-ink-muted)]";

/** Rangée des cartes d'un territoire : celles du joueur, ou les clubs qui manquent. */
export function TerritoryCards({
  game,
  albumId,
  showsMissing,
}: {
  readonly game: ReadyGame;
  readonly albumId: string;
  readonly showsMissing: boolean;
}) {
  const [selection, setSelection] = useState<CardDialogSelection | null>(null);
  const [missing, setMissing] = useState<Club | null>(null);
  const holdings = useMemo(
    () => holdingsByClub(game.collection),
    [game.collection],
  );
  const album = game.albums.find(({ id }) => id === albumId);
  const clubs = album ? albumClubs(album, game.clubs) : [];
  const shown = clubs.filter(({ id }) => holdings.has(id) !== showsMissing);

  return (
    <>
      {shown.length > 0 ? (
        <ul
          aria-label={showsMissing ? "Clubs manquants" : "Mes cartes"}
          className={cn(
            styles.row,
            CARD_SIZE,
            ROW_HEIGHT,
            "shrink-0 gap-2.5 px-4 py-2",
          )}
        >
          {shown.map((club) => {
            const owned = holdings.get(club.id);
            return (
              <li key={club.id} className={styles.item}>
                {owned ? (
                  <button
                    type="button"
                    onClick={() =>
                      setSelection({
                        club,
                        rarity: owned.bestRarity,
                        copies: owned.copies,
                      })
                    }
                    className="block w-full rounded-lg text-left"
                  >
                    <ClubCard club={club} rarity={owned.bestRarity} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMissing(club)}
                    className={cn("block w-full text-left", ON_PAPER)}
                  >
                    <CardSlot club={club} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p
          className={cn(
            CARD_SIZE,
            ROW_HEIGHT,
            "text-ink-muted grid shrink-0 place-items-center px-4 text-center",
          )}
        >
          {showsMissing
            ? "Il ne manque rien ici !"
            : "Pas encore de carte ici."}
        </p>
      )}
      <CardDialog selection={selection} onClose={() => setSelection(null)} />
      <MissingClubSheet club={missing} onClose={() => setMissing(null)} />
    </>
  );
}

/** Où se trouve un club que le joueur n'a pas encore. */
function MissingClubSheet({
  club,
  onClose,
}: {
  readonly club: Club | null;
  readonly onClose: () => void;
}) {
  return (
    <PaperSheet
      title={club?.name ?? "Club manquant"}
      isOpen={club !== null}
      onClose={onClose}
    >
      {club ? (
        <>
          <p>
            {club.city}, {departmentName(club.department)} ({club.department})
          </p>
          <p className="text-ink-muted text-sm">
            {regionName(clubRegion(club))} · {getDivision(club.division).label}
          </p>
          <div className={cn("mx-auto mt-4 w-36", ON_PAPER)}>
            <CardSlot club={club} />
          </div>
        </>
      ) : null}
    </PaperSheet>
  );
}
