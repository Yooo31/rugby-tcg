"use client";

import { AsyncButton } from "@/components/ui/async-button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { gainText } from "@/components/ui/reward";
import { duplicateCount, DUPLICATES_PER_BOOSTER } from "@/domain";
import type { ReadyGame } from "@/features/game";

const duplicatesText = (count: number) =>
  `${count} doublon${count > 1 ? "s" : ""}`;

/**
 * Échange de doublons contre un booster bonus. Contenu seul, sans titre ni
 * cadre, et sans couleur de texte : il prend celle du panneau qui l'accueille.
 */
export function RecycleDuplicates({ game }: { readonly game: ReadyGame }) {
  const duplicates = duplicateCount(game.collection);
  const missing = DUPLICATES_PER_BOOSTER - duplicates;
  const isReady = missing <= 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-display text-2xl font-bold tabular-nums">
          {duplicatesText(duplicates)}
        </p>
        <p className="text-sm">{DUPLICATES_PER_BOOSTER} = 1 booster</p>
      </div>
      <ProgressBar
        ratio={duplicates / DUPLICATES_PER_BOOSTER}
        label={`${duplicatesText(duplicates)} sur ${DUPLICATES_PER_BOOSTER}`}
        complete={isReady}
      />
      <p className="text-sm">
        {isReady
          ? "Les plus communs partent d'abord. Vous gardez toujours un exemplaire de chaque carte."
          : `Encore ${duplicatesText(missing)} pour un booster.`}
      </p>
      <AsyncButton
        onAction={game.recycleDuplicates}
        pendingLabel="Échange…"
        doneMessage={`Doublons recyclés : ${gainText({ ingots: 0, boosters: 1 })}`}
        disabled={!isReady}
      >
        Recycler {DUPLICATES_PER_BOOSTER} doublons
      </AsyncButton>
    </div>
  );
}
