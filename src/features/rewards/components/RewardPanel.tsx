"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AsyncButton } from "@/components/ui/async-button";
import { PaperSheet } from "@/components/ui/paper-sheet";
import type { PendingReward } from "@/domain";
import type { ReadyGame } from "@/features/game";
import { useClaimAll } from "../hooks/useClaimAll";

export interface PanelProps {
  readonly game: ReadyGame;
  /** Récompenses que ce panneau peut prendre. */
  readonly rewards: readonly PendingReward[];
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** Cadre commun aux deux panneaux : contenu, refus éventuel, « Tout récupérer ». */
export function RewardPanel({
  title,
  game,
  rewards,
  concerns,
  isOpen,
  onClose,
  children,
}: PanelProps & {
  readonly title: string;
  readonly concerns: (reward: PendingReward) => boolean;
  readonly children: ReactNode;
}) {
  const { run, refusal } = useClaimAll(game, concerns);
  const count = rewards.length;

  return (
    <PaperSheet
      title={title}
      isOpen={isOpen}
      onClose={onClose}
      footer={
        count > 0 ? (
          <AsyncButton
            size="lg"
            block
            onAction={run}
            pendingLabel="Récupération…"
          >
            Tout récupérer
          </AsyncButton>
        ) : null
      }
    >
      <KeepFocus watched={count}>
        {refusal ? (
          <p role="alert" className="mb-4 text-sm font-semibold text-pretty">
            {refusal}
          </p>
        ) : null}
        {children}
      </KeepFocus>
    </PaperSheet>
  );
}

/**
 * Le bouton touché disparaît avec sa récompense : le clavier reste dans le
 * panneau à chaque changement de `watched`.
 */
export function KeepFocus({
  watched,
  children,
}: {
  readonly watched: string | number;
  readonly children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (document.activeElement === document.body) ref.current?.focus();
  }, [watched]);
  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      {children}
    </div>
  );
}
