"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { PaperSheet } from "@/components/ui/paper-sheet";
import { PendingLabel } from "@/components/ui/pending-label";
import { IngotAmount } from "@/components/ui/reward";
import {
  BOOSTER_SIZE,
  LOCAL_BOOSTER_PRICES,
  localChoices,
  pendingRewards,
  type LocalArea,
} from "@/domain";
import { useOpenAndStore } from "@/features/boosters";
import type { ReadyGame } from "@/features/game";
import type { GamePanel } from "@/features/rewards";

interface LocalBoosterActionProps {
  readonly game: ReadyGame;
  /** Territoire affiché par la fiche. */
  readonly area: LocalArea;
  readonly onShowPanel: (panel: GamePanel) => void;
}

/** « Booster d'ici » : le booster du territoire affiché, ou pourquoi il n'y en a pas. */
export function LocalBoosterAction({
  game,
  area,
  onShowPanel,
}: LocalBoosterActionProps) {
  const { open, isOpening } = useOpenAndStore();
  const [isShort, setIsShort] = useState(false);
  const price = LOCAL_BOOSTER_PRICES[area.kind];
  const missing = price - game.ingots;
  const hasBooster = localChoices(game.clubs, area.kind).some(
    ({ area: { id } }) => id === area.id,
  );

  if (!hasBooster)
    return (
      <p className="text-ink-muted self-center text-sm text-balance">
        Moins de {BOOSTER_SIZE} clubs : pas de booster ici.
      </p>
    );

  return (
    <>
      <Button
        className="px-3"
        aria-busy={isOpening}
        onClick={() => {
          if (isOpening) return;
          if (missing > 0) setIsShort(true);
          else open({ kind: "local", area });
        }}
      >
        {isOpening ? (
          <PendingLabel>Ouverture…</PendingLabel>
        ) : (
          <>
            Booster d&apos;ici <IngotAmount amount={price} />
          </>
        )}
      </Button>
      <IngotShortage
        game={game}
        missing={missing}
        isOpen={isShort}
        onClose={() => setIsShort(false)}
        onShowPanel={(panel) => {
          setIsShort(false);
          onShowPanel(panel);
        }}
      />
    </>
  );
}

/** Ce qui manque, et où le trouver : d'abord ce qui se gagne, puis la boutique. */
function IngotShortage({
  game,
  missing,
  isOpen,
  onClose,
  onShowPanel,
}: {
  readonly game: ReadyGame;
  readonly missing: number;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onShowPanel: (panel: GamePanel) => void;
}) {
  const rewards = pendingRewards(game, game).length;
  return (
    <PaperSheet
      title={`Il manque ${missing} lingot${missing > 1 ? "s" : ""}`}
      isOpen={isOpen}
      onClose={onClose}
    >
      <p>Les récompenses et les missions du jour en rapportent.</p>
      <div className="mt-4 grid gap-2.5">
        {rewards > 0 ? (
          <Button
            size="lg"
            block
            className="px-2"
            onClick={() => onShowPanel("rewards")}
          >
            Prendre mes récompenses ({rewards})
          </Button>
        ) : null}
        <Button
          size="lg"
          block
          variant={rewards > 0 ? "secondary" : "primary"}
          onClick={() => onShowPanel("missions")}
        >
          Voir mes missions
        </Button>
        <ButtonLink href="/boutique" size="lg" block variant="secondary">
          Voir la boutique
        </ButtonLink>
      </div>
    </PaperSheet>
  );
}
