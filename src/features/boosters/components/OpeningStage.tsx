"use client";

import * as m from "motion/react-m";
import type { ReactNode, RefObject } from "react";
import { PendingLabel } from "@/components/ui/pending-label";
import { IngotAmount } from "@/components/ui/reward";
import { SoundButton } from "@/components/ui/sound-toggle";
import { LOCAL_BOOSTER_PRICES } from "@/domain";
import type { OpenedBooster, ReadyGame } from "@/features/game";
import { cn } from "@/lib/utils";
import { SHAKE_DURATION_MS } from "../hooks/useOpeningShow";
import { canPlay3D } from "../hooks/usePackScene";
import { bestPull, bestPullLabel, OPENING_SOUNDS } from "../lib/best-pull";
import {
  boostersLeft,
  canOpen,
  type BoosterRequest,
} from "../lib/booster-request";
import type { PackVariant } from "../lib/pack-variant";
import { BoosterOverlay, OverlayActions, QuietButton } from "./BoosterOverlay";
import { BoosterPack } from "./BoosterPack";
import { BoosterReveal } from "./BoosterReveal";
import { BoosterSummary } from "./BoosterSummary";

/** Laisse à la 3D le temps d'arriver avant de montrer l'image, en secondes. */
const IMAGE_DELAY = 0.4;

export type OpeningStep =
  /** `opened` : tirage du serveur, `null` tant qu'on l'attend. */
  | { readonly name: "opening"; readonly opened: OpenedBooster | null }
  | { readonly name: "reveal"; readonly opened: OpenedBooster }
  | { readonly name: "summary"; readonly opened: OpenedBooster };

interface OpeningStageProps {
  readonly game: ReadyGame;
  readonly request: BoosterRequest | null;
  readonly step: OpeningStep | null;
  readonly variant: PackVariant;
  /** La scène 3D y pose son canvas. */
  readonly screenRef: RefObject<HTMLDivElement | null>;
  readonly isOverlayOpen: boolean;
  readonly hasTakenOff: boolean;
  /** La scène 3D est dans le plein écran ; sinon, l'image la remplace. */
  readonly has3D: boolean;
  readonly onSkip: () => void;
  readonly onRevealed: (opened: OpenedBooster) => void;
  readonly onAgain: () => void;
  readonly onStore: () => void;
}

/** Ce que montre le plein écran à chaque étape de l'ouverture. */
export function OpeningStage({
  game,
  request,
  step,
  variant,
  screenRef,
  isOverlayOpen,
  hasTakenOff,
  has3D,
  onSkip,
  onRevealed,
  onAgain,
  onStore,
}: OpeningStageProps) {
  const isOpening = step?.name === "opening";
  const announcement =
    isOpening && step.opened ? bestPullLabel(bestPull(step.opened)) : "";

  const overlay = () => {
    switch (step?.name) {
      case "reveal":
        return {
          label: "Révélation des cartes",
          onEscape: () => onRevealed(step.opened),
        };
      case "summary":
        return { label: "Résumé du booster", onEscape: onStore };
      default:
        return {
          label: `Ouverture du booster. ${announcement}`,
          onEscape: onSkip,
        };
    }
  };

  return (
    <>
      <BoosterOverlay
        isOpen={isOverlayOpen}
        fadesIn={hasTakenOff}
        {...overlay()}
      >
        {step && step.name !== "opening" ? (
          <BoosterReveal
            cards={step.opened.cards}
            special={step.opened.special}
            clubsById={game.clubsById}
            onDone={() => onRevealed(step.opened)}
            summary={
              step.name === "summary"
                ? (faceUp) => (
                    <BoosterSummary
                      cards={step.opened.cards}
                      special={step.opened.special}
                      clubsById={game.clubsById}
                      faceUp={faceUp}
                      again={request ? againLabel(game, request) : null}
                      onAgain={onAgain}
                      onStore={onStore}
                    />
                  )
                : null
            }
          />
        ) : null}
        {isOpening && isOverlayOpen && !has3D ? (
          <PackImage variant={variant} hasCards={step.opened !== null} />
        ) : null}
        {/* La 3D se fond dans la pile de vraies cartes, posée juste dessous. */}
        <div
          ref={screenRef}
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 z-20",
            !isOpening &&
              "hidden opacity-0 transition-[opacity,display] transition-discrete duration-200",
          )}
        />
        {isOpening && isOverlayOpen ? (
          // À la place de « Tout révéler » à l'étape suivante.
          <OverlayActions
            isAppearing
            secondary={openingAction(step.opened !== null, has3D, onSkip)}
          />
        ) : null}
        {isOverlayOpen ? (
          <SoundButton
            upcoming={OPENING_SOUNDS}
            className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.5rem,env(safe-area-inset-right))] z-30"
          />
        ) : null}
      </BoosterOverlay>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}

/** Ce qu'on attend ; puis « Passer », si une animation se joue. */
function openingAction(
  hasCards: boolean,
  has3D: boolean,
  onSkip: () => void,
): ReactNode {
  if (!hasCards) return <PendingLabel>Ouverture…</PendingLabel>;
  if (!has3D) return null;
  return (
    // Lisible aussi quand le sachet descend dessous.
    <QuietButton onClick={onSkip} className="bg-night/70 text-chalk">
      Passer
    </QuietButton>
  );
}

/** Bouton « Encore un » du même type, prix compris ; `null` s'il n'y en a plus. */
function againLabel(game: ReadyGame, request: BoosterRequest): ReactNode {
  if (!canOpen(game, request)) return null;
  if (request.kind !== "local")
    return `Encore un booster (${boostersLeft(game)})`;
  return (
    <>
      Encore un <IngotAmount amount={LOCAL_BOOSTER_PRICES[request.area.kind]} />
    </>
  );
}

/** Le sachet en image, faute de 3D : il se secoue, puis laisse voir les cartes. */
function PackImage({
  variant,
  hasCards,
}: {
  readonly variant: PackVariant;
  readonly hasCards: boolean;
}) {
  return (
    <m.div
      className="absolute inset-x-0 top-[38.5%] mx-auto w-[min(56vw,27dvh)] -translate-y-1/2"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: canPlay3D() ? IMAGE_DELAY : 0, duration: 0.2 }}
    >
      <m.div
        // Une secousse au toucher, une autre quand les cartes sont là.
        key={hasCards ? "cards" : "waiting"}
        animate={{
          rotate: [0, -6, 6, -8, 8, 0],
          scale: [1, 1.04, 1.04, 1.08, 1.12, 1],
        }}
        transition={{ duration: SHAKE_DURATION_MS / 1000, ease: "easeInOut" }}
      >
        <BoosterPack variant={variant} />
      </m.div>
    </m.div>
  );
}
