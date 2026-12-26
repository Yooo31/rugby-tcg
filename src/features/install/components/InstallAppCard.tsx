"use client";

import { Share, SquarePlus, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useInstallMode } from "../hooks/useInstallMode";

/** Propose d'installer le jeu sur l'écran d'accueil, en mode application. */
export function InstallAppCard() {
  const { mode, install } = useInstallMode();

  if (mode === null || mode === "installed" || mode === "unavailable")
    return null;

  return (
    <section
      aria-labelledby="install-title"
      className="panel flex flex-col gap-3 p-5"
    >
      <div className="flex items-start gap-3">
        <Smartphone aria-hidden className="text-pitch size-8 shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 id="install-title" className="text-2xl font-extrabold">
            Installer l&apos;application
          </h2>
          <p className="text-chalk-muted mt-1 text-sm text-pretty">
            Le jeu en plein écran depuis votre écran d&apos;accueil, et les
            notifications quand vos boosters sont prêts.
          </p>
        </div>
      </div>
      {mode === "prompt" ? (
        <Button onClick={() => void install()} className="sm:self-start">
          Installer
        </Button>
      ) : (
        <ol className="text-chalk-muted flex flex-col gap-2 text-sm">
          <li className="flex items-center gap-2">
            <span className="text-chalk font-bold">1.</span>
            Dans Safari, touchez
            <Share
              aria-label="Partager"
              className="text-chalk size-5 shrink-0"
            />
          </li>
          <li className="flex items-center gap-2">
            <span className="text-chalk font-bold">2.</span>
            Choisissez « Sur l&apos;écran d&apos;accueil »
            <SquarePlus aria-hidden className="text-chalk size-5 shrink-0" />
          </li>
          <li className="flex items-center gap-2">
            <span className="text-chalk font-bold">3.</span>
            Ouvrez Rugby TCG depuis son icône.
          </li>
        </ol>
      )}
    </section>
  );
}
