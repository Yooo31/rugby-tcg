"use client";

import { motion } from "motion/react";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Button } from "@/components/ui/button";
import type { CosmeticIdOf } from "@/domain";
import { useEquippedCosmetics } from "@/features/cards";
import type { OpenedBooster } from "@/features/game";
import { cn } from "@/lib/utils";
import { bestPull, bestPullLabel, PULL_EFFECTS } from "../lib/best-pull";
import { drawCardBack } from "../lib/card-back-canvas";
import type { PackScene } from "../lib/pack-scene";
import type { PackVariant } from "../lib/pack-variant";
import { BoosterPack } from "./BoosterPack";

/** Durée de la secousse du sachet sans 3D, avant la révélation, en millisecondes. */
const SHAKE_DURATION_MS = 700;
/** Au-delà, on n'attend plus la 3D : les cartes sont déjà tirées. */
const MAX_SCENE_WAIT_MS = 2500;
/** Marge du canvas autour du sachet, en part de sa taille : place pour l'incliner. */
const CANVAS_MARGIN = 0.18;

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
  const { "card-back": cardBack } = useEquippedCosmetics();
  const { sceneRef, isReady } = usePackScene(boxRef, variant, cardBack);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const canOpen = !isSpent && !isOpening;

  useEffect(() => {
    void sceneRef.current?.then((scene) => scene?.setWaiting(isOpening));
  }, [sceneRef, isOpening]);

  const play = useEffectEvent(async (booster: OpenedBooster) => {
    const effect = PULL_EFFECTS[bestPull(booster)];
    const scene = await Promise.race([
      sceneRef.current,
      wait(MAX_SCENE_WAIT_MS),
    ]);
    if (!scene) return wait(SHAKE_DURATION_MS);
    await scene.setVariant(variant);
    // Certains navigateurs n'ont pas de vibreur (iPhone, ordinateur).
    navigator.vibrate?.([...effect.vibration]);
    setIsFullScreen(true);
    fillScreen(scene, boxRef.current);
    await scene.open({
      color: getComputedStyle(document.documentElement)
        .getPropertyValue(effect.colorToken)
        .trim(),
      cards: booster.cards.length + (booster.special ? 1 : 0),
      suspense: effect.suspense,
    });
  });
  const finish = useEffectEvent(onDone);

  useEffect(() => {
    if (!opened) return;
    let isCurrent = true;
    // Une animation ratée ne doit jamais retenir les cartes du joueur.
    void play(opened)
      .catch(() => undefined)
      .then(() => {
        if (isCurrent) finish();
      });
    return () => {
      isCurrent = false;
    };
  }, [opened]);

  return (
    <div
      className={cn(
        "relative w-[min(12rem,23dvh)] sm:w-56",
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
      {isFullScreen ? (
        <motion.div
          aria-hidden
          className="bg-night fixed inset-0 z-50"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
        />
      ) : null}
      {/* La scène y ajoute son canvas : au-dessus du fond, en plein écran. */}
      <div
        ref={boxRef}
        aria-hidden
        className={cn(
          "absolute inset-0",
          isFullScreen && "z-50",
          isSpent && "brightness-50 grayscale-90",
        )}
      />
      {isFullScreen ? (
        <div className="fixed inset-x-0 bottom-0 z-50 flex justify-center pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <Button
            variant="secondary"
            onClick={() =>
              void sceneRef.current?.then((scene) => scene?.skip())
            }
          >
            Passer
          </Button>
        </div>
      ) : null}
      <p role="status" className="sr-only">
        {opened ? bestPullLabel(bestPull(opened)) : null}
      </p>
    </div>
  );
}

/** Crée la scène dans `boxRef`, et la garde à la bonne taille. */
function usePackScene(
  boxRef: RefObject<HTMLDivElement | null>,
  variant: PackVariant,
  cardBack: CosmeticIdOf<"card-back">,
) {
  const sceneRef = useRef<Promise<PackScene | null> | null>(null);
  const [isReady, setIsReady] = useState(false);
  const load = useEffectEvent(() => loadScene(variant, cardBack));

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const pending = load();
    sceneRef.current = pending;
    const cleanups: (() => void)[] = [];
    let isMounted = true;
    void pending.then((scene) => {
      if (!scene || !isMounted) return;
      box.append(scene.canvas);
      cleanups.push(followBox(scene, box));
      setIsReady(true);
    });
    return () => {
      isMounted = false;
      sceneRef.current = null;
      setIsReady(false);
      for (const cleanup of cleanups) cleanup();
      void pending.then((scene) => scene?.dispose());
    };
  }, [boxRef, cardBack]);

  useEffect(() => {
    void sceneRef.current?.then((scene) =>
      // L'ancien visuel reste si le nouveau ne se charge pas.
      scene?.setVariant(variant).catch(() => undefined),
    );
  }, [variant]);

  return { sceneRef, isReady };
}

/** `null` si l'appareil ou le joueur ne veut pas de 3D. */
async function loadScene(
  variant: PackVariant,
  cardBack: CosmeticIdOf<"card-back">,
): Promise<PackScene | null> {
  if (!canPlay3D()) return null;
  try {
    const { createPackScene } = await import("../lib/pack-scene");
    await document.fonts.ready;
    const font = getComputedStyle(document.body).getPropertyValue(
      "--font-display",
    );
    return await createPackScene(
      variant,
      drawCardBack(cardBack, font || "sans-serif"),
    );
  } catch {
    return null;
  }
}

function canPlay3D(): boolean {
  return (
    "WebGL2RenderingContext" in window &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Garde le canvas autour du sachet et l'incline vers le pointeur. */
function followBox(scene: PackScene, box: HTMLElement): () => void {
  const fit = () => {
    if (scene.canvas.dataset.full !== undefined) return fillScreen(scene, box);
    const { width, height } = box.getBoundingClientRect();
    if (width === 0) return;
    const scale = 1 + 2 * CANVAS_MARGIN;
    scene.canvas.style.cssText = `position:absolute;pointer-events:none;max-width:none;left:${-CANVAS_MARGIN * 100}%;top:${-CANVAS_MARGIN * 100}%;width:${scale * 100}%;height:${scale * 100}%`;
    scene.resize({
      width: width * scale,
      height: height * scale,
      pack: { x: (width * scale) / 2, y: (height * scale) / 2, height },
    });
  };
  const point = (event: PointerEvent) => {
    const { left, top, width, height } = box.getBoundingClientRect();
    scene.point(
      (event.clientX - left - width / 2) / width,
      (event.clientY - top - height / 2) / height,
    );
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(box);
  window.addEventListener("resize", fit);
  window.addEventListener("pointermove", point);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", fit);
    window.removeEventListener("pointermove", point);
  };
}

/** Étend le canvas à tout l'écran, sans que le sachet change de place. */
function fillScreen(scene: PackScene, box: HTMLElement | null) {
  if (!box) return;
  const { left, top, width, height } = box.getBoundingClientRect();
  scene.canvas.dataset.full = "";
  scene.canvas.style.cssText =
    "position:fixed;pointer-events:none;max-width:none;inset:0;width:100%;height:100%";
  scene.resize({
    width: window.innerWidth,
    height: window.innerHeight,
    pack: { x: left + width / 2, y: top + height / 2, height },
  });
}

function wait(milliseconds: number): Promise<undefined> {
  return new Promise((resolve) =>
    setTimeout(() => resolve(undefined), milliseconds),
  );
}
