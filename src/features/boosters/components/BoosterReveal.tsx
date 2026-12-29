"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Fragment, useRef, useState, type ReactNode } from "react";
import {
  rarityLabel,
  type Club,
  type PulledCard,
  type PulledSpecialCard,
} from "@/domain";
import { cn } from "@/lib/utils";
import { bestPull, PULL_EFFECTS, type BestPull } from "../lib/best-pull";
import {
  CARD_PLACE,
  OverlayActions,
  QuietButton,
  STILL_CARDS,
} from "./BoosterOverlay";
import { cascadeEnd } from "./BoosterSummary";
import { PulledCardBadge } from "./PulledCardBadge";
import { faceShownAt, RevealCard, type RevealedCard } from "./RevealCard";
import { RevealHalo } from "./RevealHalo";
import { RevealSound } from "./RevealSound";
import { SparkBurst } from "./SparkBurst";

/** Lumière du résumé : présente, sans gêner la lecture. */
const SUMMARY_GLOW = 0.45;

interface BoosterRevealProps {
  readonly cards: readonly PulledCard[];
  /** Carte spéciale tirée en plus : révélée en dernier. */
  readonly special?: PulledSpecialCard | null;
  readonly clubsById: ReadonlyMap<string, Club>;
  /** Toutes les cartes vues, ou « Tout révéler ». */
  readonly onDone: () => void;
  /**
   * Révélation finie : le résumé prend la place de la pile, sous la même
   * lumière. Il reçoit le nombre de cartes déjà retournées.
   */
  readonly summary?: ((faceUp: number) => ReactNode) | null;
}

/**
 * Étape de la carte du dessus : de dos, en train de se retourner, ou visible.
 */
type Turn = "back" | "turning" | "front";

function toRevealed(
  cards: readonly PulledCard[],
  special: PulledSpecialCard | null,
  clubsById: ReadonlyMap<string, Club>,
): RevealedCard[] {
  const clubs = cards.flatMap((card) => {
    const club = clubsById.get(card.clubId);
    return club ? [{ pull: card.rarity, card, club }] : [];
  });
  return special ? [...clubs, { pull: "special", special }] : clubs;
}

/** Lumière derrière la carte du dessus : éteinte tant qu'elle est de dos. */
function cardHalo(pull: BestPull, index: number, turn: Turn) {
  return {
    key: index,
    pull,
    strength: turn === "back" ? 0 : 1,
    duration: PULL_EFFECTS[pull].isCharged ? 1.1 : 0.6,
    delay: 0,
  };
}

/** La même lumière que la dernière carte, adoucie, si on vient de la voir. */
function summaryHalo(pull: BestPull, total: number, faceUp: number) {
  return {
    key: total - 1,
    pull,
    strength: SUMMARY_GLOW,
    duration: 0.6,
    delay: faceUp < total ? cascadeEnd(total, faceUp) : 0,
  };
}

/** Le bouton dit déjà la suite pendant le retournement : il ne clignote pas. */
function actionLabel(turn: Turn, isLast: boolean): string {
  if (turn === "back") return "Retourner la carte";
  return isLast ? "Voir le résumé" : "Carte suivante";
}

/**
 * Révèle les cartes, dans `BoosterOverlay` : la pile sortie du sachet, de dos.
 * Une touche retourne la première ; chaque touche suivante l'envoie au loin et
 * fait avancer la carte d'après, qui se retourne d'elle-même.
 */
export function BoosterReveal({
  cards,
  special = null,
  clubsById,
  onDone,
  summary = null,
}: BoosterRevealProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [turn, setTurn] = useState<Turn>("back");
  const [isSkipping, setIsSkipping] = useState(false);
  const pile = toRevealed(cards, special, clubsById);
  const total = pile.length;
  const isLast = index === total - 1;
  const current = pile[index];
  if (!current) return null;

  // En plein retournement, la carte repart de dos : le résumé la retournera.
  const faceUp = index + (turn === "front" ? 1 : 0);
  /** « Tout révéler » pendant un retournement : il finit d'abord. */
  const revealAll = () => (turn === "turning" ? setIsSkipping(true) : onDone());
  const advance = () => {
    if (turn === "back") return setTurn("turning");
    // Un double toucher ne doit pas faire manquer la carte.
    if (turn === "turning") return;
    if (isLast) return onDone();
    setIndex(index + 1);
    setTurn("turning");
  };

  const halo = summary
    ? summaryHalo(bestPull({ cards, special }), total, faceUp)
    : cardHalo(current.pull, index, turn);

  return (
    <>
      <div className={cn(CARD_PLACE, "pointer-events-none")}>
        <AnimatePresence>
          <RevealHalo {...halo} key={halo.key} isLight={summary !== null} />
        </AnimatePresence>
      </div>

      {summary ? (
        <>
          {/* « Tout révéler » : un seul son, celui de la plus belle carte. */}
          {faceUp < total ? (
            <RevealSound
              pull={bestPull({ cards, special })}
              delayMs={cascadeEnd(total, faceUp) * 1000}
            />
          ) : null}
          {summary(faceUp)}
        </>
      ) : (
        <>
          <Progress index={index} total={total} />

          {/* Raccourci au doigt : toucher n'importe où au-dessus des boutons. */}
          <div className="absolute inset-0 cursor-pointer" onClick={advance} />

          <div
            ref={cardRef}
            className={cn(CARD_PLACE, turn !== "front" && STILL_CARDS)}
            onClick={advance}
          >
            <AnimatePresence initial={false}>
              {pile.map((revealed, position) =>
                position < index ? null : (
                  <RevealCard
                    key={position}
                    revealed={revealed}
                    depth={position - index}
                    order={total - position}
                    isFirst={position === 0}
                    isTurned={position === index && turn !== "back"}
                    onTurned={() => {
                      setTurn("front");
                      if (isSkipping) onDone();
                    }}
                  />
                ),
              )}
            </AnimatePresence>
          </div>

          {turn === "back" ? null : (
            <Fragment key={`reveal-${index}`}>
              <SparkBurst
                pull={current.pull}
                delayMs={faceShownAt(current.pull, index === 0)}
                cardRef={cardRef}
              />
              <RevealSound
                pull={current.pull}
                delayMs={faceShownAt(current.pull, index === 0)}
              />
            </Fragment>
          )}

          {/*
           * Hauteur réservée : l'arrivée du texte ne pousse rien. Téléphone
           * couché : à droite de la carte, faute de place dessous.
           */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-[calc(8rem+max(0.75rem,env(safe-area-inset-bottom)))] z-30 flex h-16 flex-col items-center justify-end px-4 text-center [@media(max-height:31rem)]:top-[28%] [@media(max-height:31rem)]:bottom-auto [@media(max-height:31rem)]:left-[calc(50%+22dvh)]"
            aria-live="polite"
          >
            <AnimatePresence>
              {turn === "front" ? (
                <PullCaption key={index} revealed={current} />
              ) : null}
            </AnimatePresence>
          </div>

          <OverlayActions
            isAppearing
            label={actionLabel(turn, isLast)}
            onAction={advance}
            secondary={
              isLast ? null : (
                <QuietButton onClick={revealAll}>Tout révéler</QuietButton>
              )
            }
          />
        </>
      )}
    </>
  );
}

/** Rareté et nouveauté de la carte qu'on vient de retourner. */
function PullCaption({ revealed }: { readonly revealed: RevealedCard }) {
  const { colorToken } = PULL_EFFECTS[revealed.pull];
  return (
    <m.div
      className="absolute bottom-0 flex flex-col items-center gap-1.5"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      <p
        className="font-display text-2xl leading-none font-bold tracking-wide uppercase"
        style={{ color: `var(${colorToken})` }}
      >
        {revealed.pull === "special"
          ? "Carte spéciale !"
          : rarityLabel(revealed.pull)}
      </p>
      {revealed.pull === "special" ? (
        <p className="text-chalk-muted text-sm whitespace-nowrap">
          {revealed.special.isNew
            ? "Une chance sur cent mille"
            : "Encore elle : un exemplaire de plus"}
        </p>
      ) : (
        <PulledCardBadge card={revealed.card} />
      )}
    </m.div>
  );
}

/** Avancement dans la pile, une barre par carte. */
function Progress({
  index,
  total,
}: {
  readonly index: number;
  readonly total: number;
}) {
  return (
    <ol
      className="absolute inset-x-0 top-[max(1.5rem,env(safe-area-inset-top))] z-30 flex justify-center gap-2"
      aria-label={`Carte ${index + 1} sur ${total}`}
    >
      {Array.from({ length: total }, (_, step) => (
        <li
          key={step}
          className={cn(
            "h-1.5 w-8 rounded-full transition-colors",
            step <= index ? "bg-chalk" : "bg-white/15",
          )}
        />
      ))}
    </ol>
  );
}
