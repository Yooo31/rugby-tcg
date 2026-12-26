"use client";

import { useMemo, useRef } from "react";
import { clubRegion, type Club, type PulledCard } from "@/domain";
import { ClubCard } from "@/features/cards";
import { useCardFlight } from "../hooks/useCardFlight";

/** Cartes en éventail : écart d'angle, et au plus de chaque côté. */
const FAN_STEP_DEG = 7;
const FAN_MAX_DEG = 21;

interface CardFlightProps {
  readonly cards: readonly PulledCard[];
  readonly clubsById: ReadonlyMap<string, Club>;
  /** La carte de France est affichée, et rien ne la couvre. */
  readonly isReady: boolean;
  /** Une carte de plus a rejoint sa région, dans l'ordre de `cards`. */
  readonly onLand: () => void;
  readonly onDone: () => void;
}

/** Les cartes rangées, en éventail au bas de l'écran, puis en vol vers leur région. */
export function CardFlight({
  cards,
  clubsById,
  isReady,
  onLand,
  onDone,
}: CardFlightProps) {
  const pileRef = useRef<HTMLUListElement>(null);
  const shown = useMemo(
    () =>
      cards.flatMap(({ clubId, rarity }) => {
        const club = clubsById.get(clubId);
        return club ? [{ club, rarity }] : [];
      }),
    [cards, clubsById],
  );
  const regions = useMemo(
    () => shown.map(({ club }) => clubRegion(club)),
    [shown],
  );
  useCardFlight({ pileRef, regions, isReady, onLand, onDone });

  return (
    <ul
      ref={pileRef}
      aria-hidden
      data-flight
      // Reflets figés : redessinés en plein vol, ils saccaderaient.
      className="pointer-events-none absolute inset-x-0 bottom-8 z-20 h-32 [--card-play:paused] motion-reduce:hidden"
    >
      {shown.map(({ club, rarity }, index) => (
        <li
          key={index}
          className="absolute bottom-0 left-1/2 -ml-11 w-22"
          // La première à partir est sur le dessus.
          style={{ zIndex: shown.length - index }}
        >
          <div
            className="origin-[50%_140%]"
            style={{ rotate: `${fanAngle(index, shown.length)}deg` }}
          >
            <ClubCard club={club} rarity={rarity} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function fanAngle(index: number, total: number): number {
  const angle = (index - (total - 1) / 2) * FAN_STEP_DEG;
  return Math.max(-FAN_MAX_DEG, Math.min(FAN_MAX_DEG, angle));
}
