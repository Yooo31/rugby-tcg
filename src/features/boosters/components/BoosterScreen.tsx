"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { areaName, pendingRewards, type LocalArea } from "@/domain";
import { GameGate, useGame, type ReadyGame } from "@/features/game";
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
  const game = useGame();
  const isLoading = game.status === "loading";
  const ready = game.status === "ready" && game.username !== null ? game : null;
  // Erreur ou pseudo à choisir : le portillon prend tout l'écran.
  if (!isLoading && !ready) return <GameGate>{() => null}</GameGate>;
  // Chargement puis jeu prêt : le même arbre, pour que le sachet rendu par le
  // serveur reste à l'écran au lieu d'être redessiné (premier affichage).
  return <Boosters game={ready} />;
}

/** Avant l'état du joueur : seuls le titre et le bouton, qui en dépendent, attendent. */
function ActionsLoading() {
  return (
    <div
      className="mx-auto flex w-full max-w-sm flex-col gap-1.5"
      aria-busy="true"
      aria-label="Chargement"
    >
      <div className="skeleton h-9" />
      <div className="skeleton h-11" />
      <div className="skeleton h-15" />
    </div>
  );
}

/**
 * La scène : décor et sachets tout de suite (rendus par le serveur), le reste
 * une fois `game` arrivé.
 */
function Boosters({ game }: { readonly game: ReadyGame | null }) {
  const { open, isOpening } = useOpenAndStore();
  const [selected, setSelected] = useState<PackVariant>("general");
  const [panel, setPanel] = useState<GamePanel | null>(null);
  const [area, setArea] = useState(DEFAULT_AREA);
  const [isPicking, setIsPicking] = useState(false);

  const requests: Record<PackVariant, BoosterRequest> = {
    general: { kind: "general" },
    regional: { kind: "local", area },
    vip: { kind: "vip" },
  };
  const request = requests[selected];
  const start = () => open(request);

  return (
    <div className="flex h-full flex-col gap-1 pb-5">
      <StadiumBackdrop />
      <BoosterShelf
        selected={selected}
        onSelect={setSelected}
        isSpent={game !== null && !isOpening && isWaiting(game, selected)}
        isCovered={panel !== null || isPicking}
        onOpen={() => {
          // Un toucher sur le sachet ne dépense jamais de lingots : ce geste
          // revient au bouton, qui porte le prix.
          if (game && request.kind !== "local" && canOpen(game, request))
            start();
        }}
      />
      {game ? (
        <GameGate>
          {(ready) => (
            <BoosterControls
              game={ready}
              request={request}
              area={area}
              panel={panel}
              isPicking={isPicking}
              onStart={start}
              onPanel={setPanel}
              onPicking={setIsPicking}
              onArea={setArea}
            />
          )}
        </GameGate>
      ) : (
        <ActionsLoading />
      )}
    </div>
  );
}

interface BoosterControlsProps {
  readonly game: ReadyGame;
  readonly request: BoosterRequest;
  readonly area: LocalArea;
  readonly panel: GamePanel | null;
  readonly isPicking: boolean;
  readonly onStart: () => void;
  readonly onPanel: (panel: GamePanel | null) => void;
  readonly onPicking: (isPicking: boolean) => void;
  readonly onArea: (area: LocalArea) => void;
}

/** Sous le sachet et autour : tout ce qui dépend du joueur. */
function BoosterControls({
  game,
  request,
  area,
  panel,
  isPicking,
  onStart,
  onPanel,
  onPicking,
  onArea,
}: BoosterControlsProps) {
  const rewards = useMemo(() => pendingRewards(game, game).length, [game]);

  const actions = () => {
    switch (request.kind) {
      case "general":
        return (
          <GeneralActions
            game={game}
            rewards={rewards}
            onOpen={onStart}
            onShowPanel={onPanel}
          />
        );
      case "local":
        return (
          <LocalActions
            game={game}
            area={area}
            areaName={areaName(area)}
            onShowPanel={onPanel}
            onChooseArea={() => onPicking(true)}
          />
        );
      case "vip":
        return <VipActions game={game} onOpen={onStart} />;
    }
  };

  return (
    <>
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
        <WelcomeTab game={game} onOpen={() => onPanel("missions")} />
      </div>
      <PanelButtons
        game={game}
        open={panel}
        onOpenChange={onPanel}
        className="absolute top-[calc(var(--hud-height)+0.375rem)] right-3"
      />
      <AreaPicker
        game={game}
        area={area}
        isOpen={isPicking}
        onClose={() => onPicking(false)}
        onPick={onArea}
      />
    </>
  );
}
