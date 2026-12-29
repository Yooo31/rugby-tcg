"use client";

import { Check, Lock } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { AsyncButton } from "@/components/ui/async-button";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PaperSection } from "@/components/ui/paper-section";
import { ProgressBar } from "@/components/ui/progress-bar";
import { gainText, RewardLabel } from "@/components/ui/reward";
import {
  SEASON_TIERS,
  SEASON_XP_PER_BOOSTER,
  SEASON_XP_PER_MISSION,
  SEASON_XP_PER_TIER,
  type Reward,
  type RewardStatus,
  type SeasonProgress,
} from "@/domain";
import { GameGate, type ReadyGame } from "@/features/game";
import { CheckoutButton } from "@/features/payments";
import { cn } from "@/lib/utils";

export function SeasonScreen() {
  return <GameGate>{(game) => <Season game={game} />}</GameGate>;
}

const DATE_FORMAT = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Paris",
});

function Season({ game }: { readonly game: ReadyGame }) {
  const progress = game.season;
  if (!progress) {
    return (
      <div className="mx-auto flex max-w-lg flex-col gap-4">
        <ScreenHeader title="Hors saison" back="/club" />
        <EmptyState
          title="Pas de saison en cours"
          description="La prochaine saison s'affichera dans Mon club. En attendant, les missions du jour continuent."
          action={<ButtonLink href="/">Mes boosters</ButtonLink>}
        />
      </div>
    );
  }
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <ScreenHeader title={progress.season.title} back="/club" />
      <SeasonSummary progress={progress} />
      {progress.hasPremium ? null : (
        <PaperSection title="Voie payante" aside="Achat unique">
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 text-sm text-pretty">
              Des récompenses en plus à chaque palier, y compris ceux déjà
              atteints, pour toute la saison.
            </p>
            <CheckoutButton
              product={{ kind: "season-pass", id: progress.season.id }}
              promotion={game.promotion}
              variant="primary"
              className="w-auto shrink-0"
            />
          </div>
        </PaperSection>
      )}
      <SeasonTrackRow game={game} progress={progress} />
    </div>
  );
}

function SeasonSummary({ progress }: { readonly progress: SeasonProgress }) {
  const isMaxed = progress.tier >= SEASON_TIERS;
  const intoTier = progress.xp - progress.tier * SEASON_XP_PER_TIER;
  return (
    <PaperSection
      title={`Palier ${progress.tier} / ${SEASON_TIERS}`}
      aside={`jusqu'au ${DATE_FORMAT.format(new Date(progress.season.endsAt - 1))}`}
    >
      <ProgressBar
        ratio={isMaxed ? 1 : intoTier / SEASON_XP_PER_TIER}
        complete={isMaxed}
        label={`Avancement vers le palier ${Math.min(progress.tier + 1, SEASON_TIERS)}`}
        onPaper
        className="h-3"
      />
      <p className="text-sm text-pretty">
        {isMaxed
          ? "Dernier palier atteint, bravo !"
          : `${progress.xpToNextTier} points avant le palier suivant.`}{" "}
        <span className="text-ink-muted">
          {`Booster ouvert\u00a0:\u00a0${SEASON_XP_PER_BOOSTER}, mission récupérée\u00a0:\u00a0${SEASON_XP_PER_MISSION}.`}
        </span>
      </p>
    </PaperSection>
  );
}

/** Les trente paliers, de gauche à droite, ouverts sur le palier courant. */
function SeasonTrackRow({
  game,
  progress,
}: {
  readonly game: ReadyGame;
  readonly progress: SeasonProgress;
}) {
  const trackRef = useRef<HTMLOListElement>(null);
  // Une fois, à l'arrivée : récupérer un palier ne déplace pas la rangée.
  useLayoutEffect(() => {
    const track = trackRef.current;
    const current = track?.querySelector<HTMLElement>("[aria-current]");
    if (!track || !current) return;
    track.scrollLeft =
      current.offsetLeft - (track.clientWidth - current.offsetWidth) / 2;
  }, []);

  return (
    <ol
      ref={trackRef}
      aria-label="Paliers de la saison"
      // Au clavier, les flèches font glisser la rangée.
      tabIndex={0}
      // `relative` : la place d'un palier se mesure depuis la rangée. À la
      // souris, il faut une barre de défilement.
      className="relative -mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 max-md:scrollbar-none sm:mx-0 sm:rounded-2xl md:pb-2"
    >
      {progress.tiers.map((entry) => {
        const isReached = entry.tier <= progress.tier;
        return (
          <li
            key={entry.tier}
            aria-current={entry.tier === progress.tier ? "step" : undefined}
            className="flex w-28 shrink-0 flex-col gap-1.5"
          >
            <span
              className={cn(
                "font-display rounded-xl py-0.5 text-center text-xl font-bold tabular-nums",
                isReached ? "bg-pitch text-night" : "bg-turf",
              )}
            >
              <span className="sr-only">Palier </span>
              {entry.tier}
            </span>
            <TrackCell
              label="Gratuit"
              reward={entry.free.reward}
              status={entry.free.status}
              onClaim={() => game.claimSeasonTier(entry.tier, "free")}
              className="bg-paper text-ink"
            />
            <TrackCell
              label="Payant"
              reward={entry.premium.reward}
              status={entry.premium.status}
              locked={!progress.hasPremium}
              onClaim={() => game.claimSeasonTier(entry.tier, "premium")}
              className="bg-night text-gold-light"
            />
          </li>
        );
      })}
    </ol>
  );
}

function TrackCell({
  label,
  reward,
  status,
  locked = false,
  onClaim,
  className,
}: {
  readonly label: string;
  readonly reward: Reward;
  readonly status: RewardStatus;
  readonly locked?: boolean;
  readonly onClaim: () => Promise<void>;
  readonly className: string;
}) {
  return (
    <div
      className={cn(
        "flex h-32 flex-col items-center gap-1 rounded-2xl p-2 text-center",
        className,
      )}
    >
      <span className="flex items-center gap-1 text-xs font-semibold">
        {locked ? <Lock aria-hidden className="size-3" /> : null}
        {label}
      </span>
      <RewardLabel
        reward={reward}
        className="my-auto flex-col gap-0 text-xl leading-tight text-current"
      />
      {status === "claimable" ? (
        <AsyncButton
          onAction={onClaim}
          pendingLabel="Un instant…"
          doneSound="reward"
          doneMessage={`Récupéré : ${gainText(reward)}`}
          className="min-h-11 w-full px-1 text-base"
          aria-label={`Récupérer la récompense ${label.toLowerCase()}`}
        >
          Récupérer
        </AsyncButton>
      ) : status === "claimed" ? (
        <span className="flex items-center gap-1 text-sm font-semibold">
          <Check aria-hidden className="size-4" />
          Récupérée
        </span>
      ) : null}
    </div>
  );
}
