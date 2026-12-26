"use client";

import { X } from "lucide-react";
import { motion } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import {
  DUPLICATES_PER_BOOSTER,
  type Club,
  type PulledCard,
  type PulledSpecialCard,
} from "@/domain";
import { cn } from "@/lib/utils";
import { dealDuration, useDealFrom } from "../hooks/useDealFrom";
import { PULL_EFFECTS } from "../lib/best-pull";
import {
  CARD_PLACE,
  OverlayActions,
  QUIET_ACTION,
  STILL_CARDS,
} from "./BoosterOverlay";
import { FlipCard } from "./FlipCard";
import { PulledCardBadge } from "./PulledCardBadge";
import { CardFace, type RevealedCard } from "./RevealCard";

/** « Tout révéler » : les cartes se posent de dos, puis se retournent en cascade. */
const CASCADE_STEP = 0.16;
const CASCADE_FLIP = 0.45;
/** La dernière, la plus rare, se fait attendre. */
const CASCADE_SUSPENSE = 0.35;

/** Début du retournement de la carte `position`, en secondes. */
function cascadeStart(position: number, total: number, faceUp: number): number {
  const suspense = position === total - 1 ? CASCADE_SUSPENSE : 0;
  return (
    dealDuration(total) * 0.7 + (position - faceUp) * CASCADE_STEP + suspense
  );
}

/** Moment où la dernière carte montre sa face. */
export function cascadeEnd(total: number, faceUp: number): number {
  return cascadeStart(total - 1, total, faceUp) + CASCADE_FLIP / 2;
}

interface BoosterSummaryProps {
  readonly cards: readonly PulledCard[];
  readonly special?: PulledSpecialCard | null;
  readonly clubsById: ReadonlyMap<string, Club>;
  /** Cartes déjà retournées pendant la révélation, les premières. */
  readonly faceUp?: number;
  readonly remaining: number;
  readonly onOpenAnother: () => void;
  /** Retour à l'écran des boosters (réserve, boutique). */
  readonly onBack: () => void;
}

/** Phrase du résumé : nouveaux clubs, carte spéciale, ou doublons. */
function summaryMessage(
  newClubs: number,
  special: PulledSpecialCard | null,
): string {
  const clubs =
    newClubs > 0
      ? `${newClubs} nouveau${newClubs > 1 ? "x" : ""} club${newClubs > 1 ? "s" : ""} dans votre collection.`
      : null;
  if (special?.isNew)
    return clubs
      ? `${clubs} Et une carte spéciale, une chance sur cent mille !`
      : "Une carte spéciale, une chance sur cent mille !";
  return (
    clubs ??
    `Que des doublons cette fois : ${DUPLICATES_PER_BOOSTER} doublons font un booster.`
  );
}

/** Toutes les cartes du booster d'un coup d'œil, dans `BoosterOverlay`. */
export function BoosterSummary({
  cards,
  special = null,
  clubsById,
  faceUp = Infinity,
  remaining,
  onOpenAnother,
  onBack,
}: BoosterSummaryProps) {
  const pileRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  /** Cartes en vol : leurs reflets animés attendent (`STILL_CARDS`). */
  const [isMoving, setIsMoving] = useState(true);
  useDealFrom(pileRef, listRef);
  const newClubs = cards.filter((card) => card.isNewClub).length;
  const shown: RevealedCard[] = cards.flatMap((card) => {
    const club = clubsById.get(card.clubId);
    return club ? [{ pull: card.rarity, card, club }] : [];
  });
  if (special) shown.push({ pull: "special", special });
  const total = shown.length;
  const settledAt =
    faceUp < total ? cascadeEnd(total, faceUp) : dealDuration(total) * 0.7;

  return (
    <>
      <div ref={pileRef} aria-hidden className={cn(CARD_PLACE, "invisible")} />

      <button
        type="button"
        onClick={onBack}
        aria-label="Fermer et revenir aux boosters"
        className="text-chalk-muted hover:text-chalk absolute top-[max(0.5rem,env(safe-area-inset-top))] right-2 z-30 grid size-11 place-items-center"
      >
        <X aria-hidden className="size-6" />
      </button>

      <div className="absolute inset-x-0 top-0 bottom-[calc(7rem+max(0.75rem,env(safe-area-inset-bottom)))] flex flex-col items-center justify-center gap-[2.5dvh] px-3 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <Settled
          at={settledAt}
          className="px-9 text-center"
          onShown={() => setIsMoving(false)}
        >
          <h2 className="text-[min(1.9rem,5dvh)] font-extrabold sm:text-[min(2.25rem,8dvh)]">
            Essai transformé
          </h2>
          <p className="text-chalk-muted mt-1.5 text-sm text-balance">
            {summaryMessage(newClubs, special)}
          </p>
        </Settled>

        <ul
          ref={listRef}
          // Trois cartes par rangée au téléphone, une seule rangée au-delà : la
          // largeur de la liste découle de celle d'une carte (`--card`).
          className={cn(
            isMoving && STILL_CARDS,
            "flex w-[calc(3*var(--card)+2*var(--gap)+1px)] flex-wrap justify-center gap-x-(--gap) gap-y-2.5 [--card:min(28vw,15.5dvh)] [--gap:0.625rem] sm:w-[calc(6*var(--card)+5*var(--gap)+1px)] sm:[--card:min(14vw,22dvh)] sm:[--gap:1rem]",
          )}
        >
          {shown.map((revealed, position) => (
            <SummaryItem
              key={position}
              revealed={revealed}
              settledAt={settledAt}
              // La pile garde son ordre : la carte du dessus part devant.
              order={position < faceUp - 1 ? 0 : total - position}
              isLastSeen={position === faceUp - 1}
              flipAt={
                position < faceUp ? null : cascadeStart(position, total, faceUp)
              }
            />
          ))}
        </ul>
      </div>

      <OverlayActions
        // Plus de booster : on retourne à la réserve, jamais d'impasse.
        isGuarded
        label={
          remaining > 0
            ? `Ouvrir un autre (${remaining})`
            : "Retour aux boosters"
        }
        onAction={remaining > 0 ? onOpenAnother : onBack}
        secondary={
          <ButtonLink
            href="/collection"
            variant="ghost"
            className={QUIET_ACTION}
          >
            Ma collection
          </ButtonLink>
        }
      />
    </>
  );
}

function SummaryItem({
  revealed,
  settledAt,
  order,
  isLastSeen,
  flipAt,
}: {
  readonly revealed: RevealedCard;
  readonly settledAt: number;
  readonly order: number;
  /** Carte qu'on regardait juste avant : elle part de sa version en grand. */
  readonly isLastSeen: boolean;
  /** Encore de dos : moment où elle se retourne, en secondes. */
  readonly flipAt: number | null;
}) {
  return (
    <li className="relative w-(--card)" style={{ zIndex: order }}>
      {/* Déplacée par `useDealFrom` ; le retournement est à l'intérieur. */}
      <div className="relative">
        {flipAt === null ? (
          <CardFace revealed={revealed} />
        ) : (
          <FlipCard
            face={<CardFace revealed={revealed} />}
            isTurned
            delay={flipAt}
            duration={CASCADE_FLIP}
            bump={PULL_EFFECTS[revealed.pull].rays > 0 ? 1.22 : 1.08}
          />
        )}
        {isLastSeen ? (
          <div
            data-full
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 origin-top-left opacity-0"
          >
            <CardFace revealed={revealed} />
          </div>
        ) : null}
      </div>
      <Settled at={settledAt} className="mt-1.5 flex h-6 justify-center">
        {revealed.pull === "special" ? (
          <span className="text-gold text-xs font-bold whitespace-nowrap">
            Carte spéciale
          </span>
        ) : (
          <PulledCardBadge card={revealed.card} isSmall />
        )}
      </Settled>
    </li>
  );
}

/** Texte qui apparaît une fois les cartes posées : rien ne lit pendant qu'elles volent. */
function Settled({
  at,
  className,
  onShown,
  children,
}: {
  readonly at: number;
  readonly className?: string;
  readonly onShown?: () => void;
  readonly children: ReactNode;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: at, duration: 0.3 }}
      onAnimationComplete={onShown}
    >
      {children}
    </motion.div>
  );
}
