"use client";

import { Gift, Target } from "lucide-react";
import { useMemo } from "react";
import { RoundButton } from "@/components/ui/round-button";
import { pendingRewards } from "@/domain";
import type { ReadyGame } from "@/features/game";
import { cn } from "@/lib/utils";
import { MissionsPanel } from "./MissionsPanel";
import { RewardsPanel } from "./RewardsPanel";

export type GamePanel = "rewards" | "missions";

interface PanelButtonsProps {
  readonly game: ReadyGame;
  /** Panneau ouvert, tenu par l'écran : un autre bouton peut ainsi l'ouvrir. */
  readonly open: GamePanel | null;
  readonly onOpenChange: (panel: GamePanel | null) => void;
  /** Place des boutons dans l'écran. */
  readonly className?: string;
}

/** Boutons ronds Récompenses et Missions, avec leurs panneaux. */
export function PanelButtons({
  game,
  open,
  onOpenChange,
  className,
}: PanelButtonsProps) {
  const rewards = useMemo(() => pendingRewards(game, game), [game]);
  const missions = rewards.filter(({ source }) => source.type === "mission");
  const close = () => onOpenChange(null);

  return (
    <div className={cn("grid w-fit gap-3", className)}>
      <RoundButton
        icon={Gift}
        label="Récompenses"
        pending={rewards.length}
        onClick={() => onOpenChange("rewards")}
      />
      <RoundButton
        icon={Target}
        label="Missions"
        pending={missions.length}
        onClick={() => onOpenChange("missions")}
      />
      <RewardsPanel
        game={game}
        rewards={rewards}
        isOpen={open === "rewards"}
        onClose={close}
      />
      <MissionsPanel
        game={game}
        rewards={missions}
        isOpen={open === "missions"}
        onClose={close}
      />
    </div>
  );
}
