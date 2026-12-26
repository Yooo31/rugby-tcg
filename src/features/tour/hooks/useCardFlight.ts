"use client";

import { useEffect, useEffectEvent, useRef, type RefObject } from "react";
import type { RegionId } from "@/domain";
import { mapAtRest, regionElement } from "../lib/region-element";

const FLIGHT_MS = 700;
/** Écart entre deux départs ; plus court quand il y a beaucoup de cartes. */
const STAGGER_MS = 110;
const MAX_DEPARTURES_MS = 1500;
/** Départ posé, arrivée franche. */
const FLIGHT_EASING = "cubic-bezier(0.5, 0, 0.3, 1)";
/** Taille de la carte quand elle se pose sur sa région. */
const LANDED_SCALE = 0.15;
const PULSE_MS = 240;

interface CardFlight {
  /** Les cartes, un élément chacune, dans l'ordre de `regions`. */
  readonly pileRef: RefObject<HTMLElement | null>;
  /** Région où va chaque carte. */
  readonly regions: readonly RegionId[];
  /** La carte de France est affichée, et rien ne la couvre. */
  readonly isReady: boolean;
  readonly onLand: () => void;
  readonly onDone: () => void;
}

/**
 * Fait voler chaque carte de la pile vers sa région, une seule fois. Sans
 * animation possible ou voulue, tout est rangé aussitôt.
 */
export function useCardFlight({
  pileRef,
  regions,
  isReady,
  onLand,
  onDone,
}: CardFlight) {
  const hasLeft = useRef(false);
  const land = useEffectEvent(onLand);
  const finish = useEffectEvent(onDone);

  useEffect(() => {
    if (!isReady) return;
    let isCurrent = true;
    const flights: Animation[] = [];

    const play = async () => {
      await nextFrame();
      if (regions[0]) await mapAtRest(regions[0]);
      if (!isCurrent) return;
      const cards = [...(pileRef.current?.children ?? [])];
      // Écran quitté en plein vol, puis retrouvé : on ne rejoue pas.
      if (hasLeft.current || !canFly()) return finish();
      hasLeft.current = true;
      const stagger = Math.min(STAGGER_MS, MAX_DEPARTURES_MS / cards.length);
      const landings = cards.map(async (card, index) => {
        const target = regions[index] && regionElement(regions[index]);
        if (!target) return;
        const flight = fly(card, target, index * stagger);
        flights.push(flight);
        await flight.finished;
        if (!isCurrent) return;
        target.animate({ scale: ["1", "1.12", "1"] }, PULSE_MS);
        land();
      });
      // Un vol annulé est rejeté : l'écran n'est plus là pour la suite.
      await Promise.allSettled(landings);
      if (isCurrent) finish();
    };

    void play();
    return () => {
      isCurrent = false;
      flights.forEach((flight) => flight.cancel());
    };
  }, [pileRef, regions, isReady]);
}

function fly(card: Element, target: Element, delay: number): Animation {
  const from = centerOf(card);
  const to = centerOf(target);
  const place = `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${LANDED_SCALE})`;
  return card.animate(
    [
      { transform: "none", opacity: 1 },
      { opacity: 1, offset: 0.8 },
      { transform: place, opacity: 0 },
    ],
    { duration: FLIGHT_MS, delay, easing: FLIGHT_EASING, fill: "forwards" },
  );
}

function centerOf(element: Element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(resolve));

function canFly(): boolean {
  return (
    "animate" in Element.prototype &&
    !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}
