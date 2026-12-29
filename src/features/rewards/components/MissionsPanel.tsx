"use client";

import { Check, Target } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { RewardLabel } from "@/components/ui/reward";
import {
  VIP_MISSION_COUNT,
  type MissionProgress,
  type PendingReward,
  type WelcomeMissionId,
  type WelcomeMissionProgress,
} from "@/domain";
import type { ReadyGame } from "@/features/game";
import { ClaimButton, PanelTile } from "./PanelTile";
import { RewardPanel, type PanelProps } from "./RewardPanel";
import { WELCOME_ICONS, WelcomeMissions } from "./WelcomeMissions";
import { useOpenWelcomePrompt } from "./WelcomePrompt";

/** Ce que ce panneau récupère : missions du jour et de bienvenue. */
export const isMissionReward = ({ source }: PendingReward) =>
  source.type === "mission" || source.type === "welcome";

/** Missions du jour : avancement, récompense, et de quoi les prendre. */
export function MissionsPanel(props: PanelProps) {
  const { game, rewards } = props;
  // Proposée sur téléphone, elle est la première mission du jour.
  const slot = game.welcomeMissions.find((entry) => entry.takesDailySlot);
  return (
    <RewardPanel {...props} title="Missions du jour" concerns={isMissionReward}>
      <WelcomeMissions game={game} rewards={rewards} />
      <ul className="grid gap-2.5" aria-label="Missions du jour">
        {slot ? <SlotTile entry={slot} /> : null}
        {game.missions.map((entry) => (
          <MissionTile
            key={entry.mission.id}
            game={game}
            entry={entry}
            pending={rewards.find(
              ({ source }) =>
                source.type === "mission" &&
                source.missionId === entry.mission.id,
            )}
          />
        ))}
      </ul>
      <p className="text-ink-muted mt-4 text-sm text-pretty">
        Nouvelles missions à minuit.
        {game.vip.isActive ? null : (
          <>
            {" "}
            <Link
              href="/vip"
              // L'écran quitté reste en mémoire : son panneau, non.
              onClick={props.onClose}
              className="underline underline-offset-2"
            >
              {VIP_MISSION_COUNT} de plus avec le pass VIP
            </Link>
          </>
        )}
      </p>
    </RewardPanel>
  );
}

/** Le bouton ouvre la popin : il dit quoi faire, pas une récompense à prendre. */
const SLOT_ACTIONS: Readonly<Record<WelcomeMissionId, string>> = {
  "first-booster": "Ouvrir",
  install: "Ajouter",
  notifications: "Activer",
};

/** Mission à faire une fois, à la place d'une mission du jour. */
function SlotTile({
  entry: { mission },
}: {
  readonly entry: WelcomeMissionProgress;
}) {
  const openPrompt = useOpenWelcomePrompt();
  return (
    <PanelTile
      icon={WELCOME_ICONS[mission.id]}
      action={
        <Button
          variant="secondary"
          onClick={() => openPrompt(mission.id)}
          className="px-3"
        >
          <span className="sr-only">{mission.title} : </span>
          {SLOT_ACTIONS[mission.id]}
        </Button>
      }
    >
      <p className="font-display text-lg leading-tight font-bold">
        {mission.title}
      </p>
      <RewardLabel reward={mission.reward} className="text-ink text-base" />
    </PanelTile>
  );
}

function MissionTile({
  game,
  entry: { mission, progress, status, isVip },
  pending,
}: {
  readonly game: ReadyGame;
  readonly entry: MissionProgress;
  /** Présente quand la mission est réussie et pas encore récupérée. */
  readonly pending: PendingReward | undefined;
}) {
  const isDone = status === "claimed";
  const renderAction = () => {
    if (pending) return <ClaimButton game={game} pending={pending} />;
    if (isDone)
      return <span className="text-ink-muted text-sm">Récupérée</span>;
    return (
      <RewardLabel reward={mission.reward} className="text-ink text-base" />
    );
  };

  return (
    <PanelTile
      icon={isDone ? Check : Target}
      isDone={isDone}
      action={renderAction()}
    >
      <p className="font-display text-lg leading-tight font-bold">
        {mission.title}
      </p>
      {isVip ? <p className="text-ink-muted text-sm">Mission VIP</p> : null}
      <div className="mt-1.5 flex items-center gap-2">
        <ProgressBar
          ratio={progress / mission.goal}
          label={`Avancement : ${mission.title}`}
          onPaper
          className="h-2 flex-1"
        />
        <span className="text-ink-muted text-sm tabular-nums">
          {progress}/{mission.goal}
        </span>
      </div>
    </PanelTile>
  );
}
