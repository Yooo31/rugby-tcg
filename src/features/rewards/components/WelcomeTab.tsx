"use client";

import { welcomeSection } from "@/domain";
import type { ReadyGame } from "@/features/game";
import { cn } from "@/lib/utils";

/**
 * Onglet « Bienvenue » de l'écran Boosters, là où arrive un nouveau joueur :
 * la mission en cours et sa place dans la suite. Il ouvre le panneau Missions,
 * où elle se récupère. Disparaît une fois toutes les missions récupérées.
 */
export function WelcomeTab({
  game,
  onOpen,
  className,
}: {
  readonly game: ReadyGame;
  readonly onOpen: () => void;
  readonly className?: string;
}) {
  const missions = welcomeSection(game.welcomeMissions);
  if (missions.length === 0) return null;
  const current = missions.find(({ status }) => status !== "claimed")!;
  // Compté sur toutes les missions : la suite ne change pas de longueur quand
  // l'une d'elles passe parmi les missions du jour.
  const rank = game.welcomeMissions.indexOf(current) + 1;
  const isClaimable = current.status === "claimable";

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "bg-paper text-ink shadow-key-paper font-display rounded-r-control flex min-h-12 flex-col items-start justify-center pt-0.5 pr-3 pb-1.5 pl-[max(0.75rem,env(safe-area-inset-left))] text-left leading-none font-bold transition duration-100 active:translate-y-0.5",
        className,
      )}
    >
      <span>
        Bienvenue{" "}
        <span className="tabular-nums">
          {rank}/{game.welcomeMissions.length}
        </span>
      </span>
      <span className="text-ink-muted mt-1 text-sm">
        {isClaimable ? "À récupérer" : current.mission.title}
      </span>
      <span className="sr-only">
        {isClaimable ? `, ${current.mission.title}` : ""} : voir les missions
      </span>
    </button>
  );
}
