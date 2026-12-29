import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AsyncButton } from "@/components/ui/async-button";
import { gainText, RewardLabel } from "@/components/ui/reward";
import type { PendingReward } from "@/domain";
import type { ReadyGame } from "@/features/game";
import { cn } from "@/lib/utils";

/** Ligne d'un panneau : pictogramme, texte, action ou état à droite. */
export function PanelTile({
  icon: Icon,
  isDone = false,
  action,
  children,
}: {
  readonly icon: LucideIcon;
  readonly isDone?: boolean;
  readonly action: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <li
      className={cn(
        "bg-paper-tile flex items-center gap-3 rounded-2xl px-3 pt-2.5 pb-3.5",
        !isDone && "shadow-key-paper",
      )}
    >
      <span
        aria-hidden
        className="bg-ink/10 grid size-11 shrink-0 place-items-center rounded-xl"
      >
        <Icon className="size-6" />
      </span>
      <div className="min-w-0 flex-1">{children}</div>
      <div className="shrink-0 text-right">{action}</div>
    </li>
  );
}

/** Récupère une seule récompense ; le bouton porte ce qu'elle rapporte. */
export function ClaimButton({
  game,
  pending: { title, reward, source },
}: {
  readonly game: ReadyGame;
  readonly pending: PendingReward;
}) {
  return (
    <AsyncButton
      variant="secondary"
      onAction={async () => {
        await game.claimReward(source);
      }}
      pendingLabel="Récupération…"
      doneSound="reward"
      doneMessage={`Récupéré : ${gainText(reward)}`}
      className="px-3"
    >
      <span className="sr-only">Récupérer {title} : </span>
      <RewardLabel
        reward={reward}
        className="flex-col gap-0 text-base leading-tight"
      />
    </AsyncButton>
  );
}
