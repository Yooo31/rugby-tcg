"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import {
  pauseMeasure,
  renewChoice,
  startMeasure,
  stopMeasure,
  trackPage,
} from "@/lib/measure";
import {
  PRIVACY_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
} from "@/lib/supabase/routes";
import { useMeasure } from "../hooks/useMeasure";
import { MeasureButtons } from "./MeasureButtons";

/** L'équipe n'est pas l'audience. */
const ADMIN_PATH = "/admin";
/**
 * Où la question se pose : à l'entrée du jeu. Ailleurs, le bandeau couvrirait
 * les onglets ou un écran qui ne défile pas ; la page Confidentialité suffit.
 */
const ASKING_PATHS: readonly string[] = [SIGN_IN_PATH, SIGN_UP_PATH];
/** Next.js pose le titre d'un écran juste après l'avoir affiché. */
const TITLE_DELAY_MS = 300;

/**
 * Demande l'accord pour mesurer l'audience, puis compte les pages vues. Rien
 * n'est chargé avant l'accord ; ne pas répondre vaut refus.
 */
export function MeasureBanner() {
  const state = useMeasure();
  const pathname = usePathname();
  const isTeam = pathname.startsWith(ADMIN_PATH);

  useEffect(() => {
    if (state !== "off") renewChoice();
  }, [state]);

  useEffect(() => {
    if (state === "denied") stopMeasure();
    if (state !== "granted") return;
    if (isTeam) {
      pauseMeasure();
      return;
    }
    startMeasure();
    const timer = setTimeout(() => trackPage(), TITLE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state, isTeam, pathname]);

  if (state !== "ask" || !ASKING_PATHS.includes(pathname)) return null;
  return (
    <section
      aria-label="Mesure d'audience"
      data-measure-banner
      className="bg-paper text-ink rounded-t-sheet fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-lg flex-col gap-3 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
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
