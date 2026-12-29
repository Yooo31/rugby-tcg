"use client";

import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useInstallMode } from "../hooks/useInstallMode";
import { InstallSteps } from "./InstallSteps";

/** Propose d'installer le jeu sur l'écran d'accueil, en mode application. */
export function InstallAppCard() {
  const { mode, guide, install } = useInstallMode();

  if (mode === null || mode === "installed" || mode === "unavailable")
    return null;

  return (
    <section
      aria-labelledby="install-title"
      className="paper flex flex-col gap-3 p-4"
    >
      <div className="flex items-start gap-3">
        <Smartphone aria-hidden className="text-turf size-8 shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 id="install-title" className="text-section font-bold normal-case">
            Installer l&apos;application
          </h2>
          <p className="text-ink-muted mt-1 text-sm text-pretty">
            Le jeu en plein écran depuis votre écran d&apos;accueil, et les
            notifications quand vos boosters sont prêts.
          </p>
        </div>
      </div>
      {mode === "prompt" ? (
        <Button onClick={() => void install()} className="sm:self-start">
          Installer
        </Button>
      ) : guide ? (
        <InstallSteps guide={guide} />
      ) : null}
    </section>
  );
}
