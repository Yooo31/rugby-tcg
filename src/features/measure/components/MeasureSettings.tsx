"use client";

import { useMeasure } from "../hooks/useMeasure";
import { MeasureButtons } from "./MeasureButtons";

const STATUS = {
  ask: "Vous n'avez pas encore choisi : votre visite n'est pas comptée.",
  granted: "Vous avez accepté : votre visite est comptée.",
  denied: "Vous avez refusé : votre visite n'est pas comptée.",
} as const;

/** Voir son choix et en changer, depuis la page Confidentialité. */
export function MeasureSettings() {
  const state = useMeasure();
  if (state === "off") return null;
  return (
    <div className="mt-3 flex max-w-sm flex-col gap-3">
      <p role="status">{STATUS[state]}</p>
      <MeasureButtons />
    </div>
  );
}
