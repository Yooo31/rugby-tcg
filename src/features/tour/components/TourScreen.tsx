"use client";

import Link from "next/link";
import { useState } from "react";
import { albumProgress, ownedClubIds } from "@/domain";
import { GameGate, type ReadyGame } from "@/features/game";
import { PanelButtons, type GamePanel } from "@/features/rewards";

/** Le Tour, écran provisoire : les régions en liste, avant la carte de France (#153). */
export function TourScreen() {
  return <GameGate>{(game) => <Tour game={game} />}</GameGate>;
}

function Tour({ game }: { readonly game: ReadyGame }) {
  const [panel, setPanel] = useState<GamePanel | null>(null);
  const owned = ownedClubIds(game.collection);
  const regions = game.albums.filter(({ rule }) => rule.type === "region");

  return (
    <div className="mx-auto flex h-full max-w-lg flex-col gap-3 pb-3">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold normal-case">Le Tour</h1>
        <PanelButtons
          game={game}
          open={panel}
          onOpenChange={setPanel}
          className="grid-flow-col pt-1.5 pr-1.5"
        />
      </header>
      <ul
        aria-label="Régions"
        className="bg-paper text-ink rounded-sheet min-h-0 flex-1 scrollbar-none overflow-y-auto px-4 py-1"
      >
        {regions.map((album) => {
          const progress = albumProgress(album, game.clubs, owned);
          return (
            <li
              key={album.id}
              className="border-paper-line border-b-2 border-dashed last:border-0"
            >
              <Link
                href={`/classeur/${album.id}`}
                className="font-display flex min-h-12 items-center justify-between gap-3 text-lg font-bold"
              >
                {album.title}{" "}
                <span className="tabular-nums">
                  {progress.owned}/{progress.total}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
