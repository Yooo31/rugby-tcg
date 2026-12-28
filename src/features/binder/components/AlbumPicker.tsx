"use client";

import { Gift, Layers, Trophy } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PaperSheet } from "@/components/ui/paper-sheet";
import { ProgressBar } from "@/components/ui/progress-bar";
import {
  albumClubs,
  albumProgress,
  albumRewardStatus,
  ownedClubIds,
  type Album,
  type AlbumRule,
} from "@/domain";
import { ClubCrest } from "@/features/cards";
import type { ReadyGame } from "@/features/game";

/** Rayons du panneau ; la France entière est rangée avec les divisions. */
const SHELVES = [
  { id: "division", label: "Divisions", types: ["all", "division"] },
  { id: "region", label: "Régions", types: ["region"] },
  { id: "department", label: "Départements", types: ["department"] },
] as const satisfies readonly {
  readonly id: string;
  readonly label: string;
  readonly types: readonly AlbumRule["type"][];
}[];

type Shelf = (typeof SHELVES)[number];

const isOnShelf = (shelf: Shelf, album: Album) =>
  shelf.types.some((type) => type === album.rule.type);

interface AlbumPickerProps {
  readonly game: ReadyGame;
  readonly current: Album | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** Panneau « Changer d'album » : dernières cartes, puis les albums par rayon. */
export function AlbumPicker({ isOpen, onClose, ...props }: AlbumPickerProps) {
  return (
    <PaperSheet title="Changer d'album" isOpen={isOpen} onClose={onClose}>
      <AlbumList {...props} onPick={onClose} />
    </PaperSheet>
  );
}

function AlbumList({
  game,
  current,
  onPick,
}: Pick<AlbumPickerProps, "game" | "current"> & {
  readonly onPick: () => void;
}) {
  const [shelf, setShelf] = useState<Shelf>(
    () =>
      SHELVES.find((entry) => current && isOnShelf(entry, current)) ??
      SHELVES[0],
  );
  const owned = ownedClubIds(game.collection);

  return (
    <div className="grid gap-3">
      <PickerLink href="/classeur" isCurrent={current === null} onPick={onPick}>
        <Layers aria-hidden className="mx-1 size-8" />
        <span className="font-display flex-1 text-xl font-bold">
          Dernières cartes
        </span>
      </PickerLink>
      <div className="grid grid-cols-3 gap-2">
        {SHELVES.map((entry) => (
          <Button
            key={entry.id}
            variant={entry.id === shelf.id ? "primary" : "secondary"}
            aria-pressed={entry.id === shelf.id}
            onClick={() => setShelf(entry)}
            className="px-1 text-base"
          >
            {entry.label}
          </Button>
        ))}
      </div>
      <ul className="grid gap-2.5">
        {game.albums
          .filter((album) => isOnShelf(shelf, album))
          .map((album) => (
            <li key={album.id}>
              <AlbumLink
                album={album}
                game={game}
                owned={owned}
                isCurrent={album.id === current?.id}
                onPick={onPick}
              />
            </li>
          ))}
      </ul>
    </div>
  );
}

function AlbumLink({
  album,
  game,
  owned,
  ...link
}: {
  readonly album: Album;
  readonly game: ReadyGame;
  readonly owned: ReadonlySet<string>;
  readonly isCurrent: boolean;
  readonly onPick: () => void;
}) {
  const clubs = albumClubs(album, game.clubs);
  // Un club que le joueur connaît, sinon le premier : le visage de l'album.
  const emblem = clubs.find(({ id }) => owned.has(id)) ?? clubs[0];
  const progress = albumProgress(album, game.clubs, owned);
  const status = albumRewardStatus(album.id, progress, game.claimedAlbumIds);

  return (
    <PickerLink href={`/classeur/${album.id}`} {...link}>
      <span aria-hidden className="w-10 shrink-0">
        {emblem ? <ClubCrest club={emblem} /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="font-display block text-xl leading-tight font-bold">
          {album.title}
        </span>
        {/* La jauge répète le décompte : inutile de la lire en plus. */}
        <span aria-hidden>
          <ProgressBar
            ratio={progress.ratio}
            label={album.title}
            onPaper
            className="mt-1 h-2"
          />
        </span>
      </span>
      <span className="text-ink-muted flex shrink-0 items-center gap-1 text-sm tabular-nums">
        {status === "claimable" ? (
          <Gift aria-label="Récompense à récupérer" className="size-5" />
        ) : null}
        {status === "claimed" ? (
          <Trophy aria-label="Album terminé" className="size-5" />
        ) : null}
        {progress.owned}/{progress.total}
      </span>
    </PickerLink>
  );
}

/** `replace` : le geste Retour quitte le classeur au lieu de refaire les albums. */
function PickerLink({
  href,
  isCurrent,
  onPick,
  children,
}: {
  readonly href: string;
  readonly isCurrent: boolean;
  readonly onPick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Link
      href={href}
      replace
      prefetch={false}
      onClick={onPick}
      aria-current={isCurrent ? "page" : undefined}
      className="bg-paper-tile shadow-key-paper aria-[current]:outline-turf flex min-h-15 items-center gap-3 rounded-2xl px-3 pt-2 pb-3 aria-[current]:outline-2"
    >
      {children}
    </Link>
  );
}
