"use client";

import { useEffect, type ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ToastProvider } from "@/components/ui/toast";
import type { Collection, SpecialCollection } from "@/domain";
import { newCardsText, useNewCards } from "@/features/cards";
import { listenForInstallPrompt } from "@/features/install";
import { GameHud } from "./components/GameHud";
import { gameErrorMessage } from "./lib/action-result";
import { useGame } from "./GameProvider";

/** Rien à signaler tant que le joueur n'est pas chargé. */
const NO_PLAYER: {
  readonly username: null;
  readonly collection: Collection;
  readonly specialCards: SpecialCollection;
} = { username: null, collection: [], specialCards: [] };

/** Coquille du jeu branchée sur l'état du joueur : progression, lingots, boosters. */
export function GameShell({ children }: { readonly children: ReactNode }) {
  const game = useGame();
  // L'invite d'installation peut arriver sur n'importe quelle page du jeu.
  useEffect(listenForInstallPrompt, []);
  const isReady = game.status === "ready";
  const newCards = useNewCards(isReady ? game : NO_PLAYER);

  return (
    <AppShell
      boosters={isReady ? game.boosters.free + game.boosters.bonus : 0}
      clubNews={{
        count: newCards.count,
        text: newCardsText(newCards.count),
      }}
      hud={isReady ? <GameHud game={game} /> : null}
    >
      <ToastProvider describeError={gameErrorMessage}>{children}</ToastProvider>
    </AppShell>
  );
}
