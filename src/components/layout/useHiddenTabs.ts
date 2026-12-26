"use client";

import { useLayoutEffect } from "react";

/**
 * Efface la barre d'onglets du téléphone tant que `isHidden` est vrai (fiche
 * posée en bas d'un écran-scène) : le cadre gagne sa hauteur. Rendue d'elle-même
 * quand l'écran est quitté. Sur grand écran, les onglets sont en haut et restent.
 */
export function useHiddenTabs(isHidden: boolean) {
  useLayoutEffect(() => {
    if (!isHidden) return;
    const { dataset } = document.documentElement;
    dataset.tabs = "hidden";
    return () => {
      delete dataset.tabs;
    };
  }, [isHidden]);
}
