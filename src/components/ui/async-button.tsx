"use client";

import { Check } from "lucide-react";
import { useEffect, useState, type ComponentProps } from "react";
import { playSound, prepareSounds, type SoundName } from "@/lib/sounds";
import { Button } from "./button";
import { PendingLabel } from "./pending-label";
import { useToast } from "./toast";

/** Le bouton garde sa coche le temps qu'on la voie. */
const DONE_MS = 1500;
/** « Réessayer » le temps de l'annonce, puis l'offre et son prix reviennent. */
const RETRY_MS = 4000;

interface AsyncButtonProps extends Omit<
  ComponentProps<typeof Button>,
  "onClick"
> {
  readonly onAction: () => Promise<void>;
  /** Ce qui se passe pendant l'attente, à côté du témoin (« Paiement… »). */
  readonly pendingLabel?: string;
  /** Annonce de la réussite : ce que le joueur a obtenu. */
  readonly doneMessage?: string;
  /** Coche affichée un instant sur le bouton, là où le joueur regarde. */
  readonly doneLabel?: string;
  /** Son joué à la réussite, avec l'annonce. */
  readonly doneSound?: SoundName;
  /** Libellé affiché si l'action échoue, jusqu'au prochain essai. */
  readonly retryLabel?: string;
}

type Phase = "idle" | "pending" | "done" | "failed";

/**
 * Bouton d'action asynchrone : dit ce qu'il fait pendant l'attente, annonce la
 * réussite ou la raison de l'échec, et propose alors de réessayer.
 */
export function AsyncButton({
  onAction,
  pendingLabel = "Un instant…",
  doneMessage,
  doneLabel,
  doneSound,
  retryLabel = "Réessayer",
  disabled,
  children,
  "aria-label": ariaLabel,
  ...props
}: AsyncButtonProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const toast = useToast();

  useEffect(() => {
    if (phase !== "done" && phase !== "failed") return;
    const timer = setTimeout(
      () => setPhase("idle"),
      phase === "done" ? DONE_MS : RETRY_MS,
    );
    return () => clearTimeout(timer);
  }, [phase]);

  const isPending = phase === "pending";
  const showsDone = phase === "done" && doneLabel !== undefined;
  const isBlocked = isPending || disabled;

  const run = async () => {
    if (isBlocked) return;
    setPhase("pending");
    if (doneSound) prepareSounds(doneSound);
    try {
      await onAction();
      setPhase("done");
      if (doneSound) playSound(doneSound);
      if (doneMessage) toast.confirm(doneMessage);
    } catch (error) {
      setPhase("failed");
      toast.fail(error);
    }
  };

  const renderContent = () => {
    if (isPending) return <PendingLabel>{pendingLabel}</PendingLabel>;
    if (showsDone)
      return (
        <span className="text-pitch inline-flex items-center gap-2 whitespace-nowrap">
          <Check aria-hidden className="size-5 shrink-0" />
          {doneLabel}
        </span>
      );
    return phase === "failed" ? retryLabel : children;
  };

  const content = renderContent();

  return (
    <Button
      {...props}
      onClick={run}
      // Pendant l'attente et la confirmation, `aria-disabled` seul : un bouton
      // `disabled` perdrait le focus du clavier et s'afficherait grisé.
      disabled={disabled && !isPending && !showsDone}
      aria-disabled={isBlocked}
      aria-busy={isPending}
      aria-label={content === children ? ariaLabel : undefined}
    >
      {content}
    </Button>
  );
}
