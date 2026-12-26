"use client";

import { useLayoutEffect } from "react";

/** Efface une barre de la coquille tant que `isHidden` est vrai (`globals.css`, `AppShell`). */
function useHiddenBar(bar: "tabs" | "hud", isHidden: boolean) {
  useLayoutEffect(() => {
    if (!isHidden) return;
    const { dataset } = document.documentElement;
    dataset[bar] = "hidden";
    return () => {
      delete dataset[bar];
    };
  }, [bar, isHidden]);
}

/**
 * Efface la barre d'onglets du téléphone (fiche posée en bas d'un écran-scène) :
 * le cadre gagne sa hauteur. Rendue d'elle-même quand l'écran est quitté. Sur
 * grand écran, les onglets sont en haut et restent.
 */
export const useHiddenTabs = (isHidden: boolean) =>
  useHiddenBar("tabs", isHidden);

/** Efface la barre du haut, onglets du grand écran compris (fête plein écran). */
export const useHiddenHud = (isHidden: boolean) =>
  useHiddenBar("hud", isHidden);
