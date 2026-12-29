"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { startMeasure, trackPage } from "@/lib/measure";
import { PRIVACY_PATH } from "@/lib/supabase/routes";
import { useMeasure } from "../hooks/useMeasure";
import { MeasureButtons } from "./MeasureButtons";

/** L'équipe n'est pas l'audience. */
const ADMIN_PATH = "/admin";

/**
 * Demande l'accord pour mesurer l'audience, puis compte les pages vues. Rien
 * n'est chargé avant l'accord. Posé en bas, sans bloquer le jeu : ne pas
 * répondre vaut refus.
 */
export function MeasureBanner() {
  const state = useMeasure();
  const pathname = usePathname();
  const isCounted = state === "granted" && !pathname.startsWith(ADMIN_PATH);

  useEffect(() => {
    if (!isCounted) return;
    startMeasure();
    trackPage();
  }, [isCounted, pathname]);

  if (state !== "ask") return null;
  return (
    <section
      aria-label="Mesure d'audience"
      className="bg-paper text-ink rounded-t-sheet fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-lg flex-col gap-4 px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
    >
      <p className="text-sm text-pretty">
        Pouvons-nous compter votre visite avec Google Analytics&nbsp;? Sans
        publicité, et rien ne change si vous refusez.{" "}
        <Link
          href={`${PRIVACY_PATH}#mesure`}
          className="underline underline-offset-2"
        >
          En savoir plus
        </Link>
      </p>
      <MeasureButtons />
    </section>
  );
}
