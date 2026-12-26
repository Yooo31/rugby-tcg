import { MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { AsyncButton } from "@/components/ui/async-button";
import { Button, ButtonLink } from "@/components/ui/button";
import { PendingLabel } from "@/components/ui/pending-label";
import { gainText, IngotAmount } from "@/components/ui/reward";
import { LOCAL_BOOSTER_PRICES } from "@/domain";
import type { ReadyGame } from "@/features/game";
import type { GamePanel } from "@/features/rewards";
import {
  boostersLeft,
  canOpen,
  type BoosterRequest,
} from "../lib/booster-request";
import { reserveStep, SINGLE_BOOSTER } from "../lib/reserve-step";
import { useIsOpening } from "./BoosterOpening";
import { BoosterPips } from "./BoosterPips";
import { NextBoosterCountdown } from "./NextBoosterCountdown";

/** Bouton principal de l'écran, à la même place pour les trois sachets. */
const MAIN = { size: "lg", block: true, className: "min-h-15 px-4" } as const;

/** Sous le sachet : son titre, son état sur une ligne, et un seul bouton. */
function ActionBlock({
  title,
  status,
  children,
}: {
  readonly title: string;
  readonly status: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-1.5 text-center">
      <h1 className="text-3xl font-extrabold normal-case">{title}</h1>
      <div className="flex min-h-11 items-center justify-center gap-3 text-[0.9375rem]">
        {status}
      </div>
      {children}
    </div>
  );
}

function OpenButton({
  onOpen,
  disabled = false,
  children,
}: {
  readonly onOpen: () => void;
  readonly disabled?: boolean;
  readonly children: ReactNode;
}) {
  const isOpening = useIsOpening();
  return (
    <Button
      {...MAIN}
      onClick={onOpen}
      disabled={disabled || isOpening}
      aria-busy={isOpening}
    >
      {isOpening ? <PendingLabel>Ouverture…</PendingLabel> : children}
    </Button>
  );
}

/** Chrono sur la ligne d'état, précédé de ce qu'on attend. */
function Countdown({
  until,
  onElapsed,
}: {
  readonly until: number;
  readonly onElapsed: () => void;
}) {
  return (
    <NextBoosterCountdown
      nextFreeAt={until}
      onElapsed={onElapsed}
      className="text-xl"
    />
  );
}

/** Booster général : la réserve, et toujours une suite quand elle est vide. */
export function GeneralActions({
  game,
  rewards,
  onOpen,
  onShowPanel,
}: {
  readonly game: ReadyGame;
  /** Récompenses à prendre. */
  readonly rewards: number;
  readonly onOpen: () => void;
  readonly onShowPanel: (panel: GamePanel) => void;
}) {
  const boosters = boostersLeft(game);
  const { nextFreeAt } = game.boosters;
  const isOpening = useIsOpening();
  // Le dernier booster est en route : son bouton le dit jusqu'au bout.
  const step = isOpening
    ? "open"
    : reserveStep({ boosters, rewards, ingots: game.ingots });

  const button = () => {
    switch (step) {
      case "open":
        return (
          <OpenButton onOpen={onOpen}>
            Ouvrir <span className="sr-only">le booster</span>
          </OpenButton>
        );
      case "rewards":
        return (
          <Button {...MAIN} onClick={() => onShowPanel("rewards")}>
            Prendre mes récompenses ({rewards})
          </Button>
        );
      case "exchange":
        return (
          <AsyncButton
            {...MAIN}
            onAction={() => game.buyBoosters(SINGLE_BOOSTER.id)}
            pendingLabel="Échange…"
            doneMessage={gainText({
              ingots: 0,
              boosters: SINGLE_BOOSTER.boosters,
            })}
          >
            1 booster contre <IngotAmount amount={SINGLE_BOOSTER.price} />
          </AsyncButton>
        );
      case "missions":
        return (
          <Button {...MAIN} onClick={() => onShowPanel("missions")}>
            Gagner des lingots
          </Button>
        );
    }
  };

  return (
    <ActionBlock
      title={
        boosters > 0
          ? `${boosters} booster${boosters > 1 ? "s" : ""} à ouvrir`
          : "Réserve vide"
      }
      status={
        <>
          <BoosterPips stock={game.boosters} />
          {nextFreeAt === null ? (
            <p>Réserve pleine</p>
          ) : (
            <Countdown until={nextFreeAt} onElapsed={game.refresh} />
          )}
        </>
      }
    >
      {button()}
    </ActionBlock>
  );
}

/** Booster local : le territoire choisi, et son prix sur le bouton. */
export function LocalActions({
  game,
  request,
  areaName,
  onOpen,
  onChooseArea,
}: {
  readonly game: ReadyGame;
  readonly request: Extract<BoosterRequest, { kind: "local" }>;
  readonly areaName: string;
  readonly onOpen: () => void;
  readonly onChooseArea: () => void;
}) {
  const { kind } = request.area;
  const adjective = kind === "region" ? "régional" : "départemental";
  const price = LOCAL_BOOSTER_PRICES[kind];
  const isOpening = useIsOpening();
  const isPayable = isOpening || canOpen(game, request);
  return (
    <ActionBlock
      title={`Booster ${adjective}`}
      status={
        <button
          type="button"
          onClick={onChooseArea}
          disabled={isOpening}
          className="bg-hud inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full px-4 font-semibold"
        >
          <MapPin aria-hidden className="size-5 shrink-0" />
          <span className="sr-only">Territoire : </span>
          <span className="truncate">{areaName}</span>
        </button>
      }
    >
      <OpenButton onOpen={onOpen} disabled={!isPayable}>
        {isPayable ? (
          <>
            Ouvrir <span className="sr-only">un booster {adjective} pour </span>
            <IngotAmount amount={price} />
          </>
        ) : (
          `Encore ${price - game.ingots} lingots`
        )}
      </OpenButton>
    </ActionBlock>
  );
}

/** Booster VIP : prêt, en attente, ou réservé au pass. */
export function VipActions({
  game,
  onOpen,
}: {
  readonly game: ReadyGame;
  readonly onOpen: () => void;
}) {
  const { status, readyAt } = game.vip.booster;
  return (
    <ActionBlock
      title="Booster VIP"
      status={
        status === "waiting" ? (
          <Countdown until={readyAt} onElapsed={game.refresh} />
        ) : (
          <p>
            {status === "ready"
              ? "Prêt à ouvrir"
              : "Cinq cartes, aucune commune"}
          </p>
        )
      }
    >
      {status === "locked" ? (
        <ButtonLink {...MAIN} href="/vip">
          Voir le pass VIP
        </ButtonLink>
      ) : (
        <OpenButton onOpen={onOpen} disabled={status !== "ready"}>
          Ouvrir <span className="sr-only">le booster VIP</span>
        </OpenButton>
      )}
    </ActionBlock>
  );
}
