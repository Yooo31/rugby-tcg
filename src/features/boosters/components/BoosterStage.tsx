"use client";

import { motion } from "motion/react";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { OpenedBooster } from "@/features/game";
import { cn } from "@/lib/utils";
import { canPlay3D, fillScreen, usePackScene } from "../hooks/usePackScene";
import { bestPull, bestPullLabel, PULL_EFFECTS } from "../lib/best-pull";
import type { PackScene } from "../lib/pack-scene";
import type { PackVariant } from "../lib/pack-variant";
import { BoosterOverlay, OverlayActions, QuietButton } from "./BoosterOverlay";
import { BoosterPack } from "./BoosterPack";

/** Durée de la secousse du sachet sans 3D, avant la révélation, en millisecondes. */
const SHAKE_DURATION_MS = 700;
/** Au-delà, on n'attend plus la 3D ni ses images : les cartes sont déjà tirées. */
const MAX_SCENE_WAIT_MS = 2500;

interface BoosterStageProps {
  readonly variant: PackVariant;
  /** Réserve vide : sachet grisé. */
  readonly isSpent: boolean;
  /** Ouverture demandée ; `opened` arrive avec la réponse du serveur. */
  readonly isOpening: boolean;
  readonly opened: OpenedBooster | null;
  /** Ouverture enchaînée depuis le résumé : le sachet arrive en plein écran. */
  readonly startsInOverlay?: boolean;
  readonly onOpen: () => void;
  /** Les cartes sont sorties : place à la révélation. */
  readonly onDone: () => void;
  /** Suite de l'ouverture (révélation, résumé), dans le même plein écran. */
  readonly result?: {
    readonly label: string;
    readonly onEscape: () => void;
    readonly content: ReactNode;
  } | null;
}

/**
 * Sachet à ouvrir, et le plein écran où tout se joue. En 3D quand l'appareil
 * le permet, sinon (animations réduites, pas de WebGL, chargement raté)
 * l'image du sachet et une secousse.
 */
export function BoosterStage({
  variant,
  isSpent,
  isOpening,
  opened,
  startsInOverlay = false,
  onOpen,
  onDone,
  result = null,
}: BoosterStageProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const { sceneRef, isReady, showImage, returnToPage } = usePackScene(
    boxRef,
    variant,
  );
  /** Le sachet a quitté la page pour le plein écran. */
  const [hasTakenOff, setHasTakenOff] = useState(false);
  const canOpen = !isSpent && !isOpening;
  const isOverlayOpen =
    result !== null || (isOpening && (startsInOverlay || hasTakenOff));

  useEffect(() => {
    void sceneRef.current?.then((scene) => scene?.setWaiting(isOpening));
  }, [sceneRef, isOpening, isReady]);

  const takeOff = (scene: PackScene) => {
    const [box, screen] = [boxRef.current, screenRef.current];
    if (!box || !screen) return;
    screen.append(scene.canvas);
    fillScreen(scene, box);
  };

  /** Le sachet suivant monte tout de suite, sans attendre le serveur. */
  const bringNext = useEffectEvent(() => {
    void sceneRef.current?.then((scene) => {
      if (!scene) return;
      takeOff(scene);
      scene.arrive();
    });
  });
  useEffect(() => {
    if (isOpening && startsInOverlay) bringNext();
  }, [isOpening, startsInOverlay]);

  useEffect(() => {
    if (!isOverlayOpen) returnToPage();
  }, [isOverlayOpen, returnToPage]);

  /** La scène, habillée du bon sachet, ou `null` si elle tarde trop. */
  const dressedScene = async (): Promise<PackScene | null> => {
    if (!canPlay3D()) return null;
    const dressed = sceneRef.current?.then(async (scene) => {
      await scene?.setVariant(variant);
      return scene;
    });
    const late = wait(MAX_SCENE_WAIT_MS).then(() => null);
    return Promise.race([dressed ?? null, late]).catch(() => null);
  };

  const play = useEffectEvent(
    async (booster: OpenedBooster, signal: AbortSignal) => {
      const scene = await dressedScene();
      if (signal.aborted) return;
      if (!scene) {
        showImage();
        return wait(SHAKE_DURATION_MS);
      }
      const effect = PULL_EFFECTS[bestPull(booster)];
      // Certains navigateurs n'ont pas de vibreur (iPhone, ordinateur).
      navigator.vibrate?.([...effect.vibration]);
      if (!startsInOverlay) {
        const isInView = isOnScreen(boxRef.current);
        setHasTakenOff(true);
        takeOff(scene);
        // Page défilée (booster régional) : sa place d'origine est hors champ.
        if (!isInView) scene.arrive();
      }
      await scene.open({
        color: getComputedStyle(document.documentElement)
          .getPropertyValue(effect.colorToken)
          .trim(),
        cards: booster.cards.length + (booster.special ? 1 : 0),
        suspense: effect.suspense,
      });
    },
  );
  const finish = useEffectEvent(onDone);

  useEffect(() => {
    if (!opened) return;
    const abort = new AbortController();
    // Une animation ratée ne doit jamais retenir les cartes du joueur.
    void Promise.resolve()
      .then(() => play(opened, abort.signal))
      .catch(() => undefined)
      .then(() => {
        if (!abort.signal.aborted) finish();
      });
    return () => {
      abort.abort();
      setHasTakenOff(false);
    };
  }, [opened]);

  const announcement = opened ? bestPullLabel(bestPull(opened)) : "";
  const skip = () => void sceneRef.current?.then((scene) => scene?.skip());

  return (
    <div
      className={cn(
        // `svh` et non `dvh` : la taille ne bouge pas avec la barre d'adresse.
        "relative w-[min(12rem,23svh)] touch-manipulation select-none sm:w-56",
        canOpen && "cursor-pointer",
      )}
    >
      {/* Raccourci au doigt : le bouton « Ouvrir le booster » reste l'accès clavier. */}
      <div onClick={canOpen ? onOpen : undefined}>
        <div className={cn(isReady && "opacity-0")}>
          <ShakingPack
            variant={variant}
            isSpent={isSpent}
            isShaking={isOpening && !isReady}
          />
        </div>
        {/* La scène y pose son canvas. */}
        <div
          ref={boxRef}
          aria-hidden
          className={cn(
            "absolute inset-0",
            isSpent && "brightness-50 grayscale-90",
          )}
        />
      </div>

      <BoosterOverlay
        isOpen={isOverlayOpen}
        fadesIn={hasTakenOff}
        label={result?.label ?? `Ouverture du booster. ${announcement}`}
        onEscape={result?.onEscape ?? skip}
      >
        {result?.content}
        <OpeningLayers
          screenRef={screenRef}
          variant={variant}
          isOpening={isOpening}
          needsImage={startsInOverlay && !isReady}
          canSkip={isReady && opened !== null}
          onSkip={skip}
        />
      </BoosterOverlay>

      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

/** Ce que le plein écran montre pendant l'ouverture, avant la révélation. */
function OpeningLayers({
  screenRef,
  variant,
  isOpening,
  needsImage,
  canSkip,
  onSkip,
}: {
  readonly screenRef: RefObject<HTMLDivElement | null>;
  readonly variant: PackVariant;
  readonly isOpening: boolean;
  /** Pas de 3D prête : l'image du sachet la remplace. */
  readonly needsImage: boolean;
  readonly canSkip: boolean;
  readonly onSkip: () => void;
}) {
  return (
    <>
      {isOpening && needsImage ? (
        <div className="absolute inset-0 grid place-items-center">
          <div className="w-[min(12rem,23svh)]">
            <ShakingPack variant={variant} isShaking />
          </div>
        </div>
      ) : null}
      {/* La 3D se fond dans la pile de vraies cartes, posée juste dessous. */}
      <div
        ref={screenRef}
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 z-20",
          !isOpening &&
            "hidden opacity-0 transition-[opacity,display] transition-discrete duration-200",
        )}
      />
      {isOpening && canSkip ? (
        // À la place de « Tout révéler » à l'étape suivante.
        <OverlayActions
          isAppearing
          secondary={
            // Lisible aussi quand le sachet descend dessous.
            <QuietButton onClick={onSkip} className="bg-night/70">
              Passer
            </QuietButton>
          }
        />
      ) : null}
    </>
  );
}

function ShakingPack({
  variant,
  isShaking,
  isSpent = false,
}: {
  readonly variant: PackVariant;
  readonly isShaking: boolean;
  readonly isSpent?: boolean;
}) {
  return (
    <motion.div
      animate={
        isShaking
          ? {
              rotate: [0, -6, 6, -8, 8, 0],
              scale: [1, 1.04, 1.04, 1.08, 1.12, 1],
            }
          : { rotate: 0, scale: 1 }
      }
      transition={{ duration: SHAKE_DURATION_MS / 1000, ease: "easeInOut" }}
    >
      <BoosterPack variant={variant} spent={isSpent} />
    </motion.div>
  );
}

/** Le milieu du sachet est-il dans la fenêtre ? */
function isOnScreen(element: HTMLElement | null): boolean {
  if (!element) return false;
  const { top, height } = element.getBoundingClientRect();
  const middle = top + height / 2;
  return middle > 0 && middle < window.innerHeight;
}

function wait(milliseconds: number): Promise<undefined> {
  return new Promise((resolve) =>
    setTimeout(() => resolve(undefined), milliseconds),
  );
}
