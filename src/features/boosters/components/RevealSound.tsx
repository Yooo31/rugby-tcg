"use client";

import { useEffect, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion";
import { playSound } from "@/lib/sounds";
import { PULL_EFFECTS, type BestPull } from "../lib/best-pull";

/** Le carton claque un peu après le début de son fichier, en millisecondes. */
const CARD_SNAP_MS = 150;

/**
 * Bruit d'une carte qui se retourne, puis la sonnerie de sa rareté. Un composant
 * par carte (`key`) : la quitter avant qu'elle se montre annule ses sons.
 */
export function RevealSound({
  pull,
  delayMs,
}: {
  readonly pull: BestPull;
  /** Moment où la face apparaît. */
  readonly delayMs: number;
}) {
  // Figé à l'arrivée : un nouveau rendu ne rejoue pas la carte.
  const [cue] = useState({ sound: PULL_EFFECTS[pull].sound, delayMs });

  useEffect(() => {
    // Animations réduites : la face est déjà là, le son aussi.
    const at = prefersReducedMotion() ? 0 : cue.delayMs;
    const cancelCard = playSound("card", Math.max(0, at - CARD_SNAP_MS));
    const cancelRarity = cue.sound ? playSound(cue.sound, at) : null;
    return () => {
      cancelCard();
      cancelRarity?.();
    };
  }, [cue]);

  return null;
}
