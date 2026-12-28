"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { ButtonLink } from "@/components/ui/button";
import { useNewCards } from "@/features/cards";
import { GameGate, type ReadyGame } from "@/features/game";
import { latestSlots } from "../lib/slots";
import { Binder } from "./Binder";

/** Le classeur, ouvert sur les dernières cartes. */
export function BinderScreen() {
  return <GameGate>{(game) => <LatestCards game={game} />}</GameGate>;
}

function LatestCards({ game }: { readonly game: ReadyGame }) {
  const { isNew, markSeen } = useNewCards(game);
  useOnLeave(markSeen);
  const slots = latestSlots(game, isNew);

  return (
    <Binder
      game={game}
      album={null}
      title="Dernières cartes"
      subtitle={`${slots.length} carte${slots.length > 1 ? "s" : ""}`}
      slots={slots}
      // Une carte de plus depuis la dernière visite : on repart du début.
      view={`latest:${slots.length}`}
      empty={
        <div className="text-ink grid justify-items-center gap-2 px-4 text-center">
          <h2 className="text-3xl font-bold">Vestiaire vide</h2>
          <p className="text-ink-muted text-sm text-pretty">
            Vos cartes se rangeront ici, page après page.
          </p>
          <ButtonLink href="/" className="mt-2">
            Ouvrir un booster
          </ButtonLink>
        </div>
      }
    />
  );
}

/**
 * Appelle `onLeave` quand l'écran est quitté (démonté, ou mis de côté par
 * Next.js) ou l'application fermée : « Nouveau » dure toute la visite.
 */
function useOnLeave(onLeave: () => void) {
  const leave = useEffectEvent(onLeave);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    // React peut défaire puis refaire l'effet aussitôt : ce n'est pas une sortie.
    clearTimeout(timer.current);
    const onPageHide = () => leave();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      timer.current = setTimeout(onPageHide);
    };
  }, []);
}
