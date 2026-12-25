"use client";

import { AnimatePresence, motion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  rarityLabel,
  type Club,
  type PulledCard,
  type PulledSpecialCard,
} from "@/domain";
import { cn } from "@/lib/utils";
import { PULL_EFFECTS } from "../lib/best-pull";
import { PulledCardBadge } from "./PulledCardBadge";
import { faceShownAt, RevealCard, type RevealedCard } from "./RevealCard";
import { RevealHalo } from "./RevealHalo";
import { SparkBurst } from "./SparkBurst";

interface BoosterRevealProps {
  readonly cards: readonly PulledCard[];
  /** Carte spéciale tirée en plus : révélée en dernier. */
  readonly special?: PulledSpecialCard | null;
  readonly clubsById: ReadonlyMap<string, Club>;
  readonly onDone: () => void;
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

/**
 * Révèle les cartes en plein écran : la pile sortie du sachet, de dos. On
 * retourne celle du dessus, elle s'envole, la suivante avance.
 */
export function BoosterReveal({
  cards,
  special = null,
  clubsById,
  onDone,
}: BoosterRevealProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [turn, setTurn] = useState<Turn>("back");
  const pile = toRevealed(cards, special, clubsById);
  const total = pile.length;
  const isLast = index === total - 1;
  const current = pile[index];

  // Avant l'affichage : aucun éclair de la page entre le sachet et la pile.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // Le focus entre dans la révélation, sans cerner un bouton au toucher.
    dialog.focus();
    return () => dialog.close();
  }, []);

  if (!current) return null;

  const advance = () => {
    if (turn === "back") return setTurn("turning");
    // Un double toucher ne doit pas faire manquer la carte.
    if (turn === "turning") return;
    if (isLast) return onDone();
    setIndex(index + 1);
    setTurn("back");
  };

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-label="Révélation des cartes"
      className="bg-night text-chalk fixed inset-0 m-0 size-full max-h-none max-w-none touch-manipulation overflow-hidden outline-none select-none"
      onCancel={(event) => {
        event.preventDefault();
        onDone();
      }}
    >
      <ol
        className="absolute inset-x-0 top-[max(1.5rem,env(safe-area-inset-top))] z-30 flex justify-center gap-2"
        aria-label={`Carte ${index + 1} sur ${total}`}
      >
        {pile.map((_, step) => (
          <li
            key={step}
            className={cn(
              "h-1.5 w-8 rounded-full transition-colors",
              step <= index ? "bg-chalk" : "bg-white/15",
            )}
          />
        ))}
      </ol>

      {/* Même place et même taille que la pile de la scène 3D. */}
      <div
        ref={cardRef}
        className="absolute top-[40.5%] left-1/2 aspect-5/7 w-[min(68vw,33dvh)] -translate-x-1/2 -translate-y-1/2 cursor-pointer"
        // Raccourci au doigt : le bouton du bas reste l'accès clavier.
        onClick={advance}
      >
        <RevealHalo
          key={`halo-${index}`}
          pull={current.pull}
          strength={turn === "back" ? 0 : 1}
          duration={PULL_EFFECTS[current.pull].isCharged ? 1.1 : 0.6}
        />
        <AnimatePresence initial={false}>
          {pile.map((revealed, position) =>
            position < index ? null : (
              <RevealCard
                key={position}
                revealed={revealed}
                depth={position - index}
                isTurned={position === index && turn !== "back"}
                onTurned={() => setTurn("front")}
              />
            ),
          )}
        </AnimatePresence>
      </div>

      {turn === "back" ? null : (
        <SparkBurst
          key={`sparks-${index}`}
          pull={current.pull}
          delayMs={faceShownAt(current.pull)}
          cardRef={cardRef}
        />
      )}

      <div className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div
          className="flex min-h-16 flex-col items-center justify-end gap-1.5 text-center"
          aria-live="polite"
        >
          {turn === "front" ? <PullCaption revealed={current} /> : null}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button size="lg" onClick={advance}>
            {turn !== "front"
              ? "Retourner la carte"
              : isLast
                ? "Voir le résumé"
                : "Carte suivante"}
          </Button>
          {/* Garde sa place sur la dernière carte : l'autre bouton ne saute pas. */}
          <Button
            size="lg"
            variant="ghost"
            onClick={onDone}
            className={cn(isLast && "invisible")}
          >
            Tout révéler
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/** Rareté et nouveauté de la carte qu'on vient de retourner. */
function PullCaption({ revealed }: { readonly revealed: RevealedCard }) {
  const { colorToken } = PULL_EFFECTS[revealed.pull];
  return (
    <motion.div
      className="flex flex-col items-center gap-1.5"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      <p
        className="font-display text-2xl font-bold tracking-wide uppercase"
        style={{ color: `var(${colorToken})` }}
      >
        {revealed.pull === "special"
          ? "Carte spéciale !"
          : rarityLabel(revealed.pull)}
      </p>
      {revealed.pull === "special" ? (
        <p className="text-chalk-muted text-sm">
          {revealed.special.isNew
            ? "Une chance sur cent mille. Elle rejoint votre collection."
            : "Encore elle : un exemplaire de plus."}
        </p>
      ) : (
        <PulledCardBadge card={revealed.card} />
      )}
    </motion.div>
  );
}
