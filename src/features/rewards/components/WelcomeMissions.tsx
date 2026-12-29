"use client";

import { Bell, Check, Lock, Package, Smartphone } from "lucide-react";
import { RewardLabel } from "@/components/ui/reward";
import {
  hasWelcomeToShow,
  type PendingReward,
  type WelcomeMissionId,
  type WelcomeMissionProgress,
} from "@/domain";
import type { ReadyGame } from "@/features/game";
import { InstallAppCard } from "@/features/install";
import { NotificationsToggle } from "@/features/notifications";
import { ClaimButton, PanelTile } from "./PanelTile";

export const WELCOME_ICONS = {
  "first-booster": Package,
  install: Smartphone,
  notifications: Bell,
} as const satisfies Record<WelcomeMissionId, unknown>;

/**
 * Missions de bienvenue, en tête du panneau Missions, tant qu'une n'est pas
 * récupérée. Celle qui prend la place d'une mission du jour est montrée avec
 * les missions du jour, pas ici.
 */
export function WelcomeMissions({
  game,
  rewards,
}: {
  readonly game: ReadyGame;
  readonly rewards: readonly PendingReward[];
}) {
  const missions = game.welcomeMissions.filter(
    ({ takesDailySlot }) => !takesDailySlot,
  );
  if (!hasWelcomeToShow(missions)) return null;
  const isInstallProposed = missions.length < game.welcomeMissions.length;
  return (
    <section aria-labelledby="welcome-missions-title" className="mb-5">
      <h3
        id="welcome-missions-title"
        className="font-display mb-2 text-xl font-bold"
      >
        Bienvenue
      </h3>
      <ul className="grid gap-2.5">
        {missions.map((entry) => (
          <WelcomeTile
            key={entry.mission.id}
            game={game}
            entry={entry}
            lockedText={
              isInstallProposed
                ? "Après l'ajout à l'écran d'accueil"
                : "Après la première mission"
            }
            pending={rewards.find(
              ({ source }) =>
                source.type === "welcome" &&
                source.missionId === entry.mission.id,
            )}
          />
        ))}
      </ul>
    </section>
  );
}

function WelcomeTile({
  game,
  entry: { mission, status, isUnlocked },
  lockedText,
  pending,
}: {
  readonly game: ReadyGame;
  readonly entry: WelcomeMissionProgress;
  /** Ce qui débloque la mission. */
  readonly lockedText: string;
  readonly pending: PendingReward | undefined;
}) {
  const isDone = status === "claimed";
  const isToDo = status === "locked" && isUnlocked;
  const renderAction = () => {
    if (pending) return <ClaimButton game={game} pending={pending} />;
    if (isDone)
      return <span className="text-ink-muted text-sm">Récupérée</span>;
    return (
      <RewardLabel reward={mission.reward} className="text-ink text-base" />
    );
  };
  const icon = isDone ? Check : isUnlocked ? WELCOME_ICONS[mission.id] : Lock;

  return (
    <PanelTile icon={icon} isDone={isDone} action={renderAction()}>
      <p className="font-display text-lg leading-tight font-bold">
        {mission.title}
      </p>
      {isUnlocked ? null : (
        <p className="text-ink-muted text-sm">{lockedText}</p>
      )}
      {isToDo && mission.id === "first-booster" ? (
        <p className="text-ink-muted text-sm text-pretty">
          Touchez le sachet de l&apos;écran Boosters pour l&apos;ouvrir.
        </p>
      ) : null}
      {/* Le bouton dit lui-même à quoi servent les notifications. */}
      {isToDo && mission.id === "notifications" ? (
        <div className="mt-2">
          <NotificationsToggle
            onSubscribed={game.refresh}
            installHelp={<InstallAppCard />}
          />
        </div>
      ) : null}
    </PanelTile>
  );
}
