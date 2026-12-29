"use client";

import { useSyncExternalStore } from "react";
import {
  choiceCookie,
  isMeasured,
  readChoice,
  startMeasure,
  stopMeasure,
  type MeasureChoice,
} from "@/lib/measure";

/** `off` : rien à demander ici (aperçu, local, rendu serveur). */
type MeasureState = MeasureChoice | "ask" | "off";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  // De retour sur cet onglet : le choix a pu changer dans un autre.
  document.addEventListener("visibilitychange", listener);
  return () => {
    listeners.delete(listener);
    document.removeEventListener("visibilitychange", listener);
  };
}

const currentState = (): MeasureState =>
  isMeasured(window.location.hostname)
    ? (readChoice(document.cookie) ?? "ask")
    : "off";

/** Enregistre le choix et l'applique aussitôt. */
export function chooseMeasure(choice: MeasureChoice): void {
  document.cookie = choiceCookie(choice);
  if (choice === "granted") startMeasure();
  else stopMeasure();
  listeners.forEach((listener) => listener());
}

export const useMeasure = (): MeasureState =>
  useSyncExternalStore(subscribe, currentState, () => "off");
