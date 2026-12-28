"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { PaperSheet } from "@/components/ui/paper-sheet";
import { PendingLabel } from "@/components/ui/pending-label";
import { IngotAmount } from "@/components/ui/reward";
import { LOCAL_BOOSTER_PRICES, pendingRewards, type LocalArea } from "@/domain";
import type { ReadyGame } from "@/features/game";
import type { GamePanel } from "@/features/rewards";
import { useOpenAndStore } from "../hooks/useOpenAndStore";

interface LocalBoosterButtonProps extends Pick<
  ComponentProps<typeof Button>,
  "size" | "block" | "className"
> {
  readonly game: ReadyGame;
  readonly area: LocalArea;
  readonly onShowPanel: (panel: GamePanel) => void;
  /** Ce que fait le bouton ; le prix le suit. */
  readonly children: ReactNode;
}

/** Ouvre un booster local à son prix ou, faute de lingots, dit où en gagner. */
export function LocalBoosterButton({
  game,
  area,
  onShowPanel,
  children,
  ...style
}: LocalBoosterButtonProps) {
  const { open, isOpening } = useOpenAndStore();
  const [isShort, setIsShort] = useState(false);
  const price = LOCAL_BOOSTER_PRICES[area.kind];
  const missing = price - game.ingots;

  return (
    <>
      <Button
        {...style}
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
            {children} <IngotAmount amount={price} />
          </>
        )}
      </Button>
      <IngotShortage
        game={game}
        missing={missing}
        isOpen={isShort && missing > 0}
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
        <ButtonLink
          href="/boutique"
          // L'écran quitté reste en mémoire : ce panneau, non.
          onClick={onClose}
          size="lg"
          block
          variant="secondary"
        >
          Voir la boutique
        </ButtonLink>
      </div>
    </PaperSheet>
  );
}
