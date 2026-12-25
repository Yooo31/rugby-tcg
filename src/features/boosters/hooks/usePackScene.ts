import * as Sentry from "@sentry/nextjs";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { CosmeticIdOf } from "@/domain";
import { useEquippedCosmetics } from "@/features/cards";
import { drawCardBack } from "../lib/card-back-canvas";
import type { PackScene } from "../lib/pack-scene";
import type { PackVariant } from "../lib/pack-variant";

/** Marge du canvas autour du sachet, en part de sa taille : place pour flotter. */
const CANVAS_MARGIN = 0.18;
/** Reprises après une perte de la carte graphique, avant de s'en tenir à l'image. */
const MAX_RECOVERIES = 3;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** L'appareil et le joueur veulent-ils de la 3D ? */
export function canPlay3D(): boolean {
  return (
    "WebGL2RenderingContext" in window &&
    !window.matchMedia(REDUCED_MOTION).matches
  );
}

/**
 * Scène 3D du sachet, posée dans `boxRef`. `isReady` : elle est à l'écran ;
 * sinon, c'est à l'image du sachet de l'être.
 */
export function usePackScene(
  boxRef: RefObject<HTMLElement | null>,
  variant: PackVariant,
) {
  const { "card-back": cardBack } = useEquippedCosmetics();
  const sceneRef = useRef<Promise<PackScene | null> | null>(null);
  const recoveries = useRef(0);
  /** Remet le canvas à la taille de la page, quoi qu'il lui soit arrivé. */
  const refit = useRef(() => {});
  const [isReady, setIsReady] = useState(false);
  /** Change pour recréer la scène. */
  const [generation, setGeneration] = useState(0);
  const load = useEffectEvent((onLost: () => void) =>
    loadScene(variant, cardBack, onLost),
  );

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let isCurrent = true;
    let unfollow = () => {};
    const pending = load(() => {
      if (!isCurrent) return;
      setIsReady(false);
      recoveries.current += 1;
      if (recoveries.current <= MAX_RECOVERIES)
        return setGeneration((count) => count + 1);
      // On renonce : la scène morte ne doit plus servir à rien.
      sceneRef.current = Promise.resolve(null);
      void pending.then((scene) => scene?.canvas.remove());
    });
    sceneRef.current = pending;
    void pending.then((scene) => {
      if (!scene || !isCurrent) return;
      box.append(scene.canvas);
      const follow = followBox(scene, box);
      unfollow = follow.stop;
      refit.current = follow.refit;
      setIsReady(true);
    });
    return () => {
      isCurrent = false;
      sceneRef.current = null;
      setIsReady(false);
      unfollow();
      void pending.then((scene) => scene?.dispose());
    };
  }, [boxRef, cardBack, generation]);

  useEffect(() => {
    void sceneRef.current?.then((scene) =>
      // L'ancien visuel reste si le nouveau ne se charge pas.
      scene?.setVariant(variant).catch(() => undefined),
    );
  }, [variant]);

  // Le joueur change le réglage « réduire les animations » en cours de route.
  useEffect(() => {
    if (!("WebGL2RenderingContext" in window)) return;
    const setting = window.matchMedia(REDUCED_MOTION);
    const reload = () => setGeneration((count) => count + 1);
    setting.addEventListener("change", reload);
    return () => setting.removeEventListener("change", reload);
  }, []);

  /** Repasse à l'image : la scène n'est pas en état de jouer l'ouverture. */
  const showImage = useCallback(() => {
    setIsReady(false);
    void sceneRef.current?.then((scene) => scene?.canvas.remove());
  }, []);

  /** Ramène un sachet neuf dans la page, après le plein écran. */
  const returnToPage = useCallback(() => {
    void sceneRef.current?.then((scene) => {
      const box = boxRef.current;
      if (!scene || !box || scene.canvas.parentElement === box) return;
      scene.reset();
      box.append(scene.canvas);
      refit.current();
    });
  }, [boxRef]);

  return { sceneRef, isReady, showImage, returnToPage };
}

/** `null` si la 3D n'est pas possible. */
async function loadScene(
  variant: PackVariant,
  cardBack: CosmeticIdOf<"card-back">,
  onLost: () => void,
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
      onLost,
    );
  } catch (error) {
    // Le joueur garde l'image ; nous, on veut savoir si c'est général.
    Sentry.captureException(error);
    return null;
  }
}

/** Garde le canvas autour du sachet quand sa taille change. */
function followBox(scene: PackScene, box: HTMLElement) {
  let size = "";
  const fit = () => {
    // Pendant l'ouverture, le canvas a quitté la page pour le plein écran.
    if (scene.canvas.parentElement !== box) return fillScreen(scene, box);
    const { width, height } = box.getBoundingClientRect();
    // Sur téléphone, la barre d'adresse qui se replie déclenche des `resize`
    // en rafale : redessiner pour rien ferait trembler le sachet.
    if (width === 0 || size === `${width}x${height}`) return;
    size = `${width}x${height}`;
    const scale = 1 + 2 * CANVAS_MARGIN;
    const offset = `${-CANVAS_MARGIN * 100}%`;
    const extent = `${scale * 100}%`;
    scene.canvas.style.cssText = `position:absolute;pointer-events:none;max-width:none;left:${offset};top:${offset};width:${extent};height:${extent}`;
    scene.resize({
      width: width * scale,
      height: height * scale,
      pack: { x: (width * scale) / 2, y: (height * scale) / 2, height },
    });
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(box);
  window.addEventListener("resize", fit);
  const stop = () => {
    observer.disconnect();
    window.removeEventListener("resize", fit);
  };
  const refit = () => {
    size = "";
    fit();
  };
  return { stop, refit };
}

/** Étend le canvas à tout l'écran, sans que le sachet change de place. */
export function fillScreen(scene: PackScene, box: HTMLElement) {
  const { left, top, width, height } = box.getBoundingClientRect();
  scene.canvas.style.cssText =
    "position:absolute;pointer-events:none;max-width:none;inset:0;width:100%;height:100%";
  scene.resize({
    width: window.innerWidth,
    height: window.innerHeight,
    pack: { x: left + width / 2, y: top + height / 2, height },
  });
}
