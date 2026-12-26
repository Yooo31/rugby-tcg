"use client";

import { useEffect, type ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ToastProvider } from "@/components/ui/toast";
import { listenForInstallPrompt } from "@/features/install";
import { GameHud } from "./components/GameHud";
import { gameErrorMessage } from "./lib/action-result";
import { useGame } from "./GameProvider";

/** Coquille du jeu branchée sur l'état du joueur : progression, lingots, boosters. */
export function GameShell({ children }: { readonly children: ReactNode }) {
  const game = useGame();
  // L'invite d'installation peut arriver sur n'importe quelle page du jeu.
  useEffect(listenForInstallPrompt, []);
  const isReady = game.status === "ready";

  return (
    <AppShell
      boosters={isReady ? game.boosters.free + game.boosters.bonus : 0}
      hud={isReady ? <GameHud game={game} /> : null}
    >
      <ToastProvider describeError={gameErrorMessage}>{children}</ToastProvider>
    </AppShell>
  );
}
