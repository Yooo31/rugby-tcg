"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { areaName, pendingRewards, type LocalArea } from "@/domain";
import { GameGate, type ReadyGame } from "@/features/game";
import { WelcomeOfferLink } from "@/features/payments";
import { PanelButtons, WelcomeTab, type GamePanel } from "@/features/rewards";
import { ODDS_PATH } from "@/lib/supabase/routes";
import { useOpenAndStore } from "../hooks/useOpenAndStore";
import { canOpen, type BoosterRequest } from "../lib/booster-request";
import type { PackVariant } from "../lib/pack-variant";
import { AreaPicker } from "./AreaPicker";
import { GeneralActions, LocalActions, VipActions } from "./BoosterActions";
import { BoosterShelf } from "./BoosterShelf";
import { StadiumBackdrop } from "./StadiumBackdrop";

/** Territoire proposé d'abord : la région qui compte le plus de clubs. */
const DEFAULT_AREA: LocalArea = { kind: "region", id: "occ" };

/** Rien à ouvrir pour l'instant, et une heure à laquelle revenir. */
function isWaiting(game: ReadyGame, variant: PackVariant): boolean {
  if (variant === "general") return !canOpen(game, { kind: "general" });
  return variant === "vip" && game.vip.booster.status === "waiting";
}

/** L'écran principal : un sachet sous les projecteurs, et un seul bouton. */
export function BoosterScreen() {
  return <GameGate>{(game) => <Boosters game={game} />}</GameGate>;
}

function Boosters({ game }: { readonly game: ReadyGame }) {
  const { open, isOpening } = useOpenAndStore();
  const [selected, setSelected] = useState<PackVariant>("general");
  const [panel, setPanel] = useState<GamePanel | null>(null);
  const [area, setArea] = useState(DEFAULT_AREA);
  const [isPicking, setIsPicking] = useState(false);
  const rewards = useMemo(() => pendingRewards(game, game).length, [game]);

  const requests: Record<PackVariant, BoosterRequest> = {
    general: { kind: "general" },
    regional: { kind: "local", area },
    vip: { kind: "vip" },
  };
  const request = requests[selected];
  const start = () => open(request);

  const actions = () => {
    switch (request.kind) {
      case "general":
        return (
          <GeneralActions
            game={game}
            rewards={rewards}
            onOpen={start}
            onShowPanel={setPanel}
          />
        );
      case "local":
        return (
          <LocalActions
            game={game}
            area={area}
            areaName={areaName(area)}
            onShowPanel={setPanel}
            onChooseArea={() => setIsPicking(true)}
          />
        );
      case "vip":
        return <VipActions game={game} onOpen={start} />;
    }
  };

  return (
    <div className="flex h-full flex-col gap-1 pb-5">
      <StadiumBackdrop />
      <BoosterShelf
        selected={selected}
        onSelect={setSelected}
        isSpent={!isOpening && isWaiting(game, selected)}
        isCovered={panel !== null || isPicking}
        onOpen={() => {
          // Un toucher sur le sachet ne dépense jamais de lingots : ce geste
          // revient au bouton, qui porte le prix.
          if (request.kind !== "local" && canOpen(game, request)) start();
        }}
      />
      <div className="relative">{actions()}</div>

      {/* Obligation d'information : discret, mais à un geste de tout achat. */}
      <Link
        href={ODDS_PATH}
        className="absolute top-(--hud-height) left-[max(0.75rem,env(safe-area-inset-left))] flex min-h-11 items-center text-sm underline underline-offset-4"
      >
        Probabilités <span className="sr-only">du tirage</span>
      </Link>
      <div className="absolute top-[calc(var(--hud-height)+3rem)] left-0 grid justify-items-start gap-2">
        <WelcomeOfferLink isAvailable={game.welcomeOffer} />
        {/* Là où arrive un nouveau joueur : ce qui le guide au départ. */}
        <WelcomeTab game={game} onOpen={() => setPanel("missions")} />
      </div>
      <PanelButtons
        game={game}
        open={panel}
        onOpenChange={setPanel}
        className="absolute top-[calc(var(--hud-height)+0.375rem)] right-3"
      />
      <AreaPicker
        game={game}
        area={area}
        isOpen={isPicking}
        onClose={() => setIsPicking(false)}
        onPick={setArea}
      />
    </div>
  );
}
