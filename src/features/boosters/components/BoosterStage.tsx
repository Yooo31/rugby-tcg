"use client";

import { motion } from "motion/react";
import { useEffect, useEffectEvent, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { OpenedBooster } from "@/features/game";
import { cn } from "@/lib/utils";
import { canPlay3D, fillScreen, usePackScene } from "../hooks/usePackScene";
import { bestPull, bestPullLabel, PULL_EFFECTS } from "../lib/best-pull";
import type { PackScene } from "../lib/pack-scene";
import type { PackVariant } from "../lib/pack-variant";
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
  readonly onOpen: () => void;
  /** Les cartes sont sorties : place à la révélation. */
  readonly onDone: () => void;
}

/**
 * Sachet à ouvrir. En 3D quand l'appareil le permet, sinon (animations
 * réduites, pas de WebGL, chargement raté) l'image du sachet et une secousse.
 */
export function BoosterStage({
  variant,
  isSpent,
  isOpening,
  opened,
  onOpen,
  onDone,
}: BoosterStageProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const { sceneRef, isReady, showImage } = usePackScene(boxRef, variant);
  const canOpen = !isSpent && !isOpening;

  useEffect(() => {
    void sceneRef.current?.then((scene) => scene?.setWaiting(isOpening));
  }, [sceneRef, isOpening, isReady]);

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
      const [box, screen] = [boxRef.current, screenRef.current];
      if (!scene || !box || !screen) {
        showImage();
        return wait(SHAKE_DURATION_MS);
      }
      const effect = PULL_EFFECTS[bestPull(booster)];
      // Certains navigateurs n'ont pas de vibreur (iPhone, ordinateur).
      navigator.vibrate?.([...effect.vibration]);
      dialogRef.current?.showModal();
      dialogRef.current?.focus();
      screen.append(scene.canvas);
      fillScreen(scene, box);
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
    const dialog = dialogRef.current;
    // Une animation ratée ne doit jamais retenir les cartes du joueur.
    void play(opened, abort.signal)
      .catch(() => undefined)
      .then(() => {
        if (!abort.signal.aborted) finish();
      });
    return () => {
      abort.abort();
      // Écran quitté mais gardé en mémoire : il ne doit pas revenir en plein écran.
      if (dialog?.open) dialog.close();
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
      // Raccourci au doigt : le bouton « Ouvrir le booster » reste l'accès clavier.
      onClick={canOpen ? onOpen : undefined}
    >
      <motion.div
        className={cn(isReady && "opacity-0")}
        animate={
          isOpening && !isReady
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
      {/* La scène y pose son canvas. */}
      <div
        ref={boxRef}
        aria-hidden
        className={cn(
          "absolute inset-0",
          isSpent && "brightness-50 grayscale-90",
        )}
      />
      {/* Modal : rien d'autre n'est atteignable pendant l'ouverture. */}
      <dialog
        ref={dialogRef}
        tabIndex={-1}
        aria-label={`Ouverture du booster. ${announcement}`}
        className="bg-night fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden transition-opacity duration-300 outline-none starting:opacity-0"
        onCancel={(event) => {
          event.preventDefault();
          skip();
        }}
      >
        <div ref={screenRef} aria-hidden className="absolute inset-0" />
        <div className="absolute inset-x-0 bottom-0 flex justify-center pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <Button variant="secondary" onClick={skip}>
            Passer
          </Button>
        </div>
      </dialog>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

function wait(milliseconds: number): Promise<undefined> {
  return new Promise((resolve) =>
    setTimeout(() => resolve(undefined), milliseconds),
  );
}
