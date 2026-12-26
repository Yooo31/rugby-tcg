"use client";

import { motion } from "motion/react";
import type { Club, PulledCard, PulledSpecialCard, Rarity } from "@/domain";
import { ClubCard, SpecialCard } from "@/features/cards";
import { PULL_EFFECTS, type BestPull } from "../lib/best-pull";
import { FlipCard } from "./FlipCard";

/** Une carte à révéler : un club dans sa rareté, ou la carte spéciale. */
export type RevealedCard =
  | { readonly pull: Rarity; readonly card: PulledCard; readonly club: Club }
  | { readonly pull: "special"; readonly special: PulledSpecialCard };

/** Durées, en secondes. */
const FLIP = 0.7;
const CHARGED_FLIP = 0.95;
/** Tremblement avant qu'une carte rarissime se retourne. */
const CHARGE = 0.7;
const FLY_AWAY = 0.42;
/** La suivante attend que la place soit libre. */
const STEP_DELAY = 0.14;
const STEP_FORWARD = 0.36;

/** Décalage d'une carte sur la suivante, en part de sa taille (comme en 3D). */
const PILE_OFFSET = { x: 1.64, y: 1.05 };

const TREMBLE = [0, -1.2, 1.4, -1.8, 2, -2.2, 2.2, 0];

/** `lead` : la carte suivante se retourne en avançant, pas sous celle qui part. */
function flipTiming(pull: BestPull, isFirst: boolean) {
  const lead = isFirst ? 0 : STEP_DELAY;
  return PULL_EFFECTS[pull].isCharged
    ? { lead, charge: CHARGE, flip: CHARGED_FLIP }
    : { lead, charge: 0, flip: FLIP };
}

/** Moment où la face apparaît, en millisecondes : celui des éclats. */
export function faceShownAt(pull: BestPull, isFirst: boolean): number {
  const { lead, charge, flip } = flipTiming(pull, isFirst);
  return (lead + charge + flip * 0.45) * 1000;
}

interface RevealCardProps {
  readonly revealed: RevealedCard;
  /** Place dans la pile : 0 au-dessus. */
  readonly depth: number;
  /**
   * Ordre d'empilement, fixe pour chaque carte : celle qui s'envole reste
   * devant la suivante, même quand celle-ci prend la première place.
   */
  readonly order: number;
  /** Première de la pile : déjà en place quand on la retourne. */
  readonly isFirst: boolean;
  readonly isTurned: boolean;
  readonly onTurned: () => void;
}

export function RevealCard({
  revealed,
  depth,
  order,
  isFirst,
  isTurned,
  onTurned,
}: RevealCardProps) {
  const { isCharged } = PULL_EFFECTS[revealed.pull];
  const { lead, charge, flip } = flipTiming(revealed.pull, isFirst);

  return (
    <motion.div
      className="absolute inset-0 will-change-transform"
      style={{ zIndex: order }}
      animate={{
        x: `${depth * PILE_OFFSET.x}%`,
        y: `${depth * PILE_OFFSET.y}%`,
      }}
      exit={{
        x: "-120vw",
        rotate: -20,
        transition: { duration: FLY_AWAY, ease: "easeIn" },
      }}
      transition={{
        delay: STEP_DELAY,
        duration: STEP_FORWARD,
        ease: "easeOut",
      }}
    >
      <motion.div
        className="size-full"
        animate={
          isTurned && isCharged
            ? { rotate: TREMBLE, scale: [1, 1.04, 1.04, 1] }
            : { rotate: 0, scale: 1 }
        }
        transition={{ duration: CHARGE, delay: lead }}
      >
        <FlipCard
          face={depth === 0 ? <CardFace revealed={revealed} /> : null}
          isTurned={isTurned}
          delay={lead + charge}
          duration={flip}
          bump={1.14}
          onTurned={onTurned}
        />
      </motion.div>
    </motion.div>
  );
}

/** Face immobile : la révélation se regarde, elle ne se manipule pas. */
export function CardFace({ revealed }: { readonly revealed: RevealedCard }) {
  return revealed.pull === "special" ? (
    <SpecialCard id={revealed.special.id} />
  ) : (
    <ClubCard club={revealed.club} rarity={revealed.pull} />
  );
}
