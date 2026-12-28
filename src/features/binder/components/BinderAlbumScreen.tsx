"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  albumProgress,
  albumRewardView,
  ownedClubIds,
  type Album,
} from "@/domain";
import { useNewCards } from "@/features/cards";
import { GameGate, type ReadyGame } from "@/features/game";
import { albumSlots } from "../lib/slots";
import { AlbumReward } from "./AlbumReward";
import { Binder } from "./Binder";

/** Le classeur, ouvert sur un album. */
export function BinderAlbumScreen({ albumId }: { readonly albumId: string }) {
  return (
    <GameGate>
      {(game) => {
        const album = game.albums.find(({ id }) => id === albumId);
        return album ? (
          <AlbumPages key={album.id} game={game} album={album} />
        ) : (
          <EmptyState
            title="Album introuvable"
            description="Cet album n'existe pas ou n'existe plus."
            action={
              <ButtonLink href="/classeur" replace>
                Ouvrir le classeur
              </ButtonLink>
            }
          />
        );
      }}
    </GameGate>
  );
}

function AlbumPages({
  game,
  album,
}: {
  readonly game: ReadyGame;
  readonly album: Album;
}) {
  const [onlyMissing, setOnlyMissing] = useState(false);
  const { isNew } = useNewCards(game);
  const progress = albumProgress(
    album,
    game.clubs,
    ownedClubIds(game.collection),
  );
  const slots = albumSlots(album, game, isNew).filter(
    ({ kind }) => !onlyMissing || kind === "missing",
  );

  return (
    <Binder
      game={game}
      album={album}
      title={album.title}
      subtitle={`${progress.owned} sur ${progress.total}`}
      slots={slots}
      view={onlyMissing ? "missing" : "all"}
      caption={
        <AlbumReward
          view={albumRewardView(album.id, progress, game.claimedAlbumIds)}
          onClaim={() => game.claimAlbumReward(album.id)}
        />
      }
      control={
        // Album terminé : il n'y a plus rien à chercher.
        progress.isComplete ? null : (
          <Button
            variant={onlyMissing ? "primary" : "secondary"}
            aria-pressed={onlyMissing}
            onClick={() => setOnlyMissing(!onlyMissing)}
          >
            Manquants
          </Button>
        )
      }
    />
  );
}
