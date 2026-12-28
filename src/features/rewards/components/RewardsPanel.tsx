"use client";

import {
  BookOpen,
  Flame,
  Gift,
  Target,
  Sparkles,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { gainText } from "@/components/ui/reward";
import { streakReward, type RewardSource, type StreakProgress } from "@/domain";
import { ClaimButton, PanelTile } from "./PanelTile";
import { RewardPanel, type PanelProps } from "./RewardPanel";

const KINDS: Record<
  RewardSource["type"],
  { readonly label: string; readonly icon: LucideIcon }
> = {
  streak: { label: "Série de connexion", icon: Flame },
  giveaway: { label: "Cadeau du moment", icon: Gift },
  album: { label: "Album terminé", icon: BookOpen },
  season: { label: "Passe de saison", icon: Trophy },
  mission: { label: "Mission du jour", icon: Target },
  welcome: { label: "Mission de bienvenue", icon: Sparkles },
};

const everything = () => true;

/** Tout ce que le joueur a gagné et peut prendre maintenant. */
export function RewardsPanel(props: PanelProps) {
  const { game, rewards } = props;
  return (
    <RewardPanel {...props} title="Récompenses" concerns={everything}>
      {rewards.length > 0 ? (
        <ul className="grid gap-2.5">
          {rewards.map((pending) => {
            const { label, icon } = KINDS[pending.source.type];
            return (
              <PanelTile
                key={pending.key}
                icon={icon}
                action={<ClaimButton game={game} pending={pending} />}
              >
                <p className="font-display text-xl leading-tight font-bold">
                  {pending.title}
                </p>
                <p className="text-ink-muted text-sm">{label}</p>
              </PanelTile>
            );
          })}
        </ul>
      ) : (
        <NothingLeft streak={game.streak} />
      )}
    </RewardPanel>
  );
}

function NothingLeft({ streak }: { readonly streak: StreakProgress }) {
  const tomorrow = streak.day + 1;
  return (
    <div className="py-6 text-center">
      <p className="font-display text-2xl font-bold">Tout est récupéré</p>
      <p className="text-ink-muted mt-2 text-sm text-pretty">
        Revenez demain pour le jour {tomorrow} de votre série :{" "}
        {gainText(streakReward(tomorrow))}.
      </p>
    </div>
  );
}
