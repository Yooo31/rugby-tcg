"use client";

import { BOOSTER_SIZE, localChoices, type LocalArea } from "@/domain";
import { LocalBoosterButton } from "@/features/boosters";
import type { ReadyGame } from "@/features/game";
import type { GamePanel } from "@/features/rewards";

interface LocalBoosterActionProps {
  readonly game: ReadyGame;
  /** Territoire affiché par la fiche. */
  readonly area: LocalArea;
  readonly onShowPanel: (panel: GamePanel) => void;
}

/** « Booster d'ici » : le booster du territoire affiché, ou pourquoi il n'y en a pas. */
export function LocalBoosterAction(props: LocalBoosterActionProps) {
  const { game, area } = props;
  const hasBooster = localChoices(game.clubs, area.kind).some(
    ({ area: { id } }) => id === area.id,
  );
  if (!hasBooster)
    return (
      <p className="text-ink-muted self-center text-sm text-balance">
        Moins de {BOOSTER_SIZE} clubs : pas de booster ici.
      </p>
    );
  return (
    <LocalBoosterButton {...props} className="px-3">
      Booster d&apos;ici
    </LocalBoosterButton>
  );
}
