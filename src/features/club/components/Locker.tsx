"use client";

import { useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { holdingsByClub } from "@/domain";
import {
  CardDialog,
  ClubCard,
  useFeaturedCard,
  type CardDialogSelection,
} from "@/features/cards";
import type { ReadyGame } from "@/features/game";
import { cn } from "@/lib/utils";
import { Jersey } from "./ClubDrawings";
import styles from "./ClubScreen.module.css";

/** Le casier : le pseudo, la carte à la une et le maillot de son club. */
export function Locker({ game }: { readonly game: ReadyGame }) {
  const [selection, setSelection] = useState<CardDialogSelection | null>(null);
  const { card } = useFeaturedCard(game);
  const club = card && game.clubsById.get(card.clubId);
  const copies =
    card && holdingsByClub(game.collection).get(card.clubId)?.copies;

  return (
    <div className={cn(styles.locker, "relative")}>
      <h1 className="bg-paper text-ink absolute top-2 left-1/2 z-10 max-w-[90%] -translate-x-1/2 truncate rounded-md px-3.5 py-1 text-lg font-extrabold normal-case">
        {game.username}
      </h1>
      {club && card && copies ? (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setSelection({ club, rarity: card.rarity, copies })}
          className={cn(
            styles.inside,
            "absolute inset-x-2.5 top-11 bottom-0 overflow-hidden",
          )}
        >
          <span className="sr-only">Carte à la une : </span>
          <HangingJersey colors={club.colors} />
          <span
            className={cn(
              styles.featured,
              "absolute bottom-3.5 left-1/2 block -translate-x-1/2",
            )}
          >
            <ClubCard club={club} rarity={card.rarity} />
          </span>
        </button>
      ) : (
        <div
          className={cn(
            styles.inside,
            "absolute inset-x-2.5 top-11 bottom-0 overflow-hidden",
          )}
        >
          <HangingJersey colors={null} />
          <div className="absolute inset-x-2 bottom-4 grid justify-items-center gap-3 text-center">
            <p className="font-display text-xl leading-tight font-bold text-balance">
              Votre casier attend sa première carte
            </p>
            <ButtonLink href="/" className="px-3">
              Ouvrir un booster
            </ButtonLink>
          </div>
        </div>
      )}
      <CardDialog selection={selection} onClose={() => setSelection(null)} />
    </div>
  );
}

function HangingJersey({
  colors,
}: Pick<React.ComponentProps<typeof Jersey>, "colors">) {
  return (
    <Jersey
      colors={colors}
      className="absolute top-1.5 left-1/2 w-11/12 -translate-x-1/2 brightness-80"
    />
  );
}
