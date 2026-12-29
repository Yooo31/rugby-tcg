import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { OpenedBooster } from "@/features/game";
import { playSound } from "@/lib/sounds";
import { bestPull, PULL_EFFECTS } from "../lib/best-pull";
import { TEAR_SOUND_MS } from "../lib/opening-timeline";
import type { PackScene } from "../lib/pack-scene";
import type { PackVariant } from "../lib/pack-variant";
import type { usePackScene } from "./usePackScene";

/** Durée de la secousse du sachet sans 3D, avant la révélation, en millisecondes. */
export const SHAKE_DURATION_MS = 700;
/** Au-delà, on n'attend plus la 3D ni ses images : les cartes sont déjà tirées. */
const MAX_SCENE_WAIT_MS = 2500;

interface OpeningShow {
  readonly pack: ReturnType<typeof usePackScene>;
  readonly variant: PackVariant;
  /** Ouverture demandée ; `opened` arrive avec la réponse du serveur. */
  readonly isOpening: boolean;
  readonly opened: OpenedBooster | null;
  /** Le sachet monte dans le plein écran, au lieu de partir de sa place. */
  readonly startsInOverlay: boolean;
  /** Les cartes sont sorties : place à la révélation. */
  readonly onDone: () => void;
}

/**
 * Joue l'ouverture, en 3D si la scène est prête à temps, sinon par une secousse
 * de l'image. Quoi qu'il arrive à l'animation, `onDone` est appelé : elle ne
 * retient jamais les cartes du joueur.
 */
export function useOpeningShow({
  pack,
  variant,
  isOpening,
  opened,
  startsInOverlay,
  onDone,
}: OpeningShow) {
  /** Couche du plein écran où la scène pose son canvas. */
  const screenRef = useRef<HTMLDivElement>(null);
  /** Sachet en train de monter en plein écran, tant qu'on l'attend encore. */
  const arrival = useRef<{
    readonly scene: Promise<PackScene | null>;
    readonly giveUp: () => void;
  } | null>(null);
  /** Le sachet a quitté sa place pour le plein écran. */
  const [hasTakenOff, setHasTakenOff] = useState(false);

  const arrive = useEffectEvent(async (signal: AbortSignal) => {
    const scene = await pack.dress(variant);
    if (!scene || signal.aborted || !screenRef.current) return null;
    pack.takeOff(scene, screenRef.current, null);
    return scene;
  });

  // Le sachet monte tout de suite, sans attendre le serveur.
  useEffect(() => {
    if (!isOpening || !startsInOverlay) return;
    const entry = new AbortController();
    const giveUp = () => entry.abort();
    arrival.current = {
      scene: arrive(entry.signal).catch(() => null),
      giveUp,
    };
    return giveUp;
  }, [isOpening, startsInOverlay]);

  const { scene, isWatched } = pack;
  useEffect(() => scene?.setWaiting(isOpening), [scene, isOpening]);
  // Dessiner coûte cher à un téléphone (et à sa batterie) : seulement pendant
  // l'ouverture, ou quand le sachet au repos est vraiment sous les yeux.
  useEffect(
    () => scene?.setPaused(!isOpening && !isWatched),
    [scene, isOpening, isWatched],
  );

  const play = useEffectEvent(
    async (booster: OpenedBooster, signal: AbortSignal) => {
      const entering = startsInOverlay ? arrival.current : null;
      const ready = await Promise.race([
        entering?.scene ?? pack.dress(variant),
        wait(MAX_SCENE_WAIT_MS),
      ]).catch(() => undefined);
      if (signal.aborted) return;
      setHasTakenOff(true);
      if (!ready || !screenRef.current) {
        // Trop tard pour elle : l'image du sachet prend la suite.
        entering?.giveUp();
        playSound("tear");
        return wait(SHAKE_DURATION_MS);
      }
      const effect = PULL_EFFECTS[bestPull(booster)];
      // Certains navigateurs n'ont pas de vibreur (iPhone, ordinateur).
      navigator.vibrate?.([...effect.vibration]);
      if (!entering)
        pack.takeOff(ready, screenRef.current, pack.standing?.box ?? null);
      playSound("tear", TEAR_SOUND_MS);
      await ready.open({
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

  return { screenRef, hasTakenOff };
}

function wait(milliseconds: number): Promise<undefined> {
  return new Promise((resolve) =>
    setTimeout(() => resolve(undefined), milliseconds),
  );
}
