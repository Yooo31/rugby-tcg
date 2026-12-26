"use client";

import { motion } from "motion/react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StadiumBackdrop } from "./StadiumBackdrop";

/**
 * Place de la carte au centre de l'écran : la même pour la pile de la scène 3D
 * (`PILE_Y`), la révélation et le départ des cartes vers le résumé.
 */
export const CARD_PLACE =
  "absolute top-[38.5%] left-1/2 aspect-5/7 w-[min(68vw,33dvh)] -translate-x-1/2 -translate-y-1/2";

/**
 * Fige les reflets animés des cartes (`--card-play`, `ClubCard.module.css`)
 * pendant qu'elles bougent : les redessiner à chaque image saccade le mouvement.
 */
export const STILL_CARDS = "[--card-play:paused]";

/**
 * Après un changement d'étape, un toucher de plus visait l'étape d'avant : on
 * l'ignore, sinon il dépenserait un booster ou quitterait l'écran.
 */
const STEP_GUARD_MS = 700;

/**
 * Plein écran de l'ouverture, de la révélation et du résumé. Un seul
 * `<dialog>` du premier clic à la sortie : la page ne réapparaît jamais entre
 * deux étapes ni entre deux boosters.
 */
export function BoosterOverlay({
  isOpen,
  label,
  onEscape,
  fadesIn,
  children,
}: {
  readonly isOpen: boolean;
  /** Nom de l'étape ; en changer ramène le focus dans le plein écran. */
  readonly label: string;
  readonly onEscape: () => void;
  /** Fond en fondu : seulement quand le sachet quitte la page sous nos yeux. */
  readonly fadesIn: boolean;
  readonly children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const stepStartedAt = useRef(0);

  // Avant l'affichage : aucun éclair de la page entre le sachet et la pile.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || !isOpen) return;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, [isOpen]);

  useEffect(() => {
    // Sans cerner un bouton au toucher ; Tab mène au bouton principal.
    if (isOpen) ref.current?.focus();
    stepStartedAt.current = performance.now();
  }, [isOpen, label]);

  /** Échap ou Retour : une étape à la fois, même en insistant. */
  const escape = () => {
    if (performance.now() - stepStartedAt.current > STEP_GUARD_MS) onEscape();
  };

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={label}
      className="text-chalk fixed inset-0 m-0 size-full max-h-none max-w-none touch-manipulation overflow-hidden bg-transparent outline-none select-none backdrop:bg-transparent"
      onCancel={(event) => {
        event.preventDefault();
        escape();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        if (!event.repeat) escape();
      }}
      // Chrome finit par fermer un dialog dont on refuse la fermeture (Échap ou
      // Retour répétés) : les cartes resteraient cachées, on le rouvre.
      onClose={() => {
        if (isOpen && !ref.current?.open) ref.current?.showModal();
      }}
    >
      {/* Seul le fond apparaît en fondu : le sachet, lui, ne s'éteint pas. */}
      <div
        className={cn(
          "absolute inset-0",
          fadesIn && "transition-opacity duration-300 starting:opacity-0",
        )}
      >
        <StadiumBackdrop isDimmed />
      </div>
      {children}
    </dialog>
  );
}

/** Faux pendant les premiers instants d'une étape. */
function useIsSettled(): boolean {
  const [isSettled, setIsSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSettled(true), STEP_GUARD_MS);
    return () => clearTimeout(timer);
  }, []);
  return isSettled;
}

/**
 * Bas de l'écran, identique à chaque étape : le bouton principal garde sa place
 * et sa taille quel que soit son texte, l'action secondaire garde la sienne
 * même absente. On peut enchaîner sans déplacer le doigt.
 */
export function OverlayActions({
  label,
  onAction,
  isGuarded = false,
  isAppearing = false,
  secondary,
}: {
  /** Sans texte, la place du bouton principal reste vide. */
  readonly label?: ReactNode;
  readonly onAction?: () => void;
  /** Le bouton principal ignore lui aussi les touchers en trop. */
  readonly isGuarded?: boolean;
  readonly isAppearing?: boolean;
  readonly secondary?: ReactNode;
}) {
  const isSettled = useIsSettled();
  return (
    <motion.div
      className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-1 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      initial={isAppearing ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
    >
      <div className="h-14 w-full max-w-xs" inert={isGuarded && !isSettled}>
        {label ? (
          <Button size="lg" block onClick={onAction}>
            {label}
          </Button>
        ) : null}
      </div>
      <div
        className="flex h-12 w-full max-w-xs items-center justify-center"
        inert={!isSettled}
      >
        {secondary}
      </div>
    </motion.div>
  );
}

/** Action secondaire : un texte discret, qui ne dispute pas la place. */
export function QuietButton({
  className,
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button
      variant="ghost"
      className={cn("rounded-full text-base", className)}
      {...props}
    />
  );
}
