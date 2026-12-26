"use client";

import { useEffect, useEffectEvent } from "react";
import type { RegionId } from "@/domain";
import { regionElement } from "../lib/region-element";

/**
 * Clavier d'une région ouverte : le focus entre dans sa fiche, Échap revient
 * à la France, et le focus retrouve alors la région quittée.
 */
export function useVisitKeys(
  region: RegionId | null,
  sheet: HTMLElement | null,
  onLeave: () => void,
) {
  useEffect(() => {
    if (region === null || !sheet) return;
    sheet.querySelector("button")?.focus({ preventScroll: true });
    return () => regionElement(region)?.focus({ preventScroll: true });
  }, [region, sheet]);

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    // Une fenêtre ouverte par-dessus se ferme d'abord, elle seule.
    if (event.key !== "Escape" || document.querySelector("dialog[open]"))
      return;
    onLeave();
  });

  const isOpen = region !== null;
  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);
}
