import * as Sentry from "@sentry/nextjs";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import type { CosmeticIdOf } from "@/domain";
import { prefersReducedMotion, REDUCED_MOTION } from "@/lib/motion";
import { drawCardBack } from "../lib/card-back-canvas";
import { afterPageIdle } from "../lib/page-idle";
import type { PackScene } from "../lib/pack-scene";
import type { PackVariant } from "../lib/pack-variant";

/** Marge du canvas autour du sachet, en part de sa taille : place pour flotter. */
const CANVAS_MARGIN = 0.18;
/** Reprises après une perte de la carte graphique, avant de s'en tenir à l'image. */
const MAX_RECOVERIES = 3;

/** L'appareil et le joueur veulent-ils de la 3D ? */
export function canPlay3D(): boolean {
  return "WebGL2RenderingContext" in window && !prefersReducedMotion();
}

/** Place prêtée par un écran : la scène y pose ce sachet au repos. */
export interface PackStand {
  readonly box: HTMLElement;
  readonly variant: PackVariant;
}

/**
 * L'unique scène 3D du jeu : chargée au premier besoin, posée sur la place
 * prêtée par un écran (`lend`), ou emmenée dans le plein écran (`takeOff`)
 * puis ramenée (`comeBack`). Sans 3D, `standing` et `isAway` restent vides.
 */
export function usePackScene(cardBack: CosmeticIdOf<"card-back"> | null) {
  const sceneRef = useRef<Promise<PackScene | null> | null>(null);
  const recoveries = useRef(0);
  /** Dans le plein écran : la place d'où vient le sachet, s'il en vient. */
  const flight = useRef<{ readonly from: HTMLElement | null } | null>(null);
  const placeOnStand = useRef(() => {});
  /** Premier sachet demandé : c'est lui qui déclenche le chargement. */
  const [firstVariant, setFirstVariant] = useState<PackVariant | null>(null);
  const [stand, setStand] = useState<PackStand | null>(null);
  const [scene, setScene] = useState<PackScene | null>(null);
  /** Place où la scène remplace l'image, même pendant qu'elle s'ouvre ailleurs. */
  const [standing, setStanding] = useState<PackStand | null>(null);
  const [isAway, setIsAway] = useState(false);
  /** Un panneau couvre la place. */
  const [isCovered, setIsCovered] = useState(false);
  /** Change pour recréer la scène. */
  const [generation, setGeneration] = useState(0);
  const isWanted = firstVariant !== null && cardBack !== null;

  const load = useEffectEvent((onLost: () => void) =>
    firstVariant && cardBack
      ? loadScene(stand?.variant ?? firstVariant, cardBack, onLost)
      : Promise.resolve(null),
  );

  useEffect(() => {
    if (!isWanted) return;
    let isCurrent = true;
    const forget = () => {
      flight.current = null;
      setScene(null);
      setStanding(null);
      setIsAway(false);
    };
    const pending = load(() => {
      if (!isCurrent) return;
      forget();
      recoveries.current += 1;
      if (recoveries.current <= MAX_RECOVERIES)
        return setGeneration((count) => count + 1);
      // On renonce : la scène morte ne doit plus servir à rien.
      sceneRef.current = Promise.resolve(null);
      void pending.then((lost) => lost?.canvas.remove());
    });
    sceneRef.current = pending;
    void pending.then((loaded) => {
      if (isCurrent) setScene(loaded);
    });
    return () => {
      isCurrent = false;
      sceneRef.current = null;
      forget();
      void pending.then((old) => old?.dispose());
    };
  }, [isWanted, cardBack, generation]);

  useEffect(() => {
    if (!scene || !stand) return;
    const { box, variant } = stand;
    let isCurrent = true;
    const follow = followBox(scene, box);
    const place = async () => {
      // Pendant une ouverture, ce sachet-là ne doit pas changer d'habit.
      if (flight.current) return;
      await scene.setVariant(variant);
      if (!isCurrent || flight.current) return;
      scene.reset();
      box.append(scene.canvas);
      follow.refit();
      setStanding(stand);
    };
    // L'image reste si le visuel ne se charge pas.
    placeOnStand.current = () => void place().catch(() => undefined);
    placeOnStand.current();
    return () => {
      isCurrent = false;
      placeOnStand.current = () => {};
      follow.stop();
      if (scene.canvas.parentElement === box) scene.canvas.remove();
      setStanding(null);
    };
  }, [scene, stand]);

  // Téléphone tourné pendant l'ouverture : le plein écran suit.
  useEffect(() => {
    if (!scene || !isAway) return;
    const fit = () => fillScreen(scene, flight.current?.from ?? null);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [scene, isAway]);

  // Le joueur change le réglage « réduire les animations » en cours de route.
  useEffect(() => {
    if (!("WebGL2RenderingContext" in window)) return;
    const setting = window.matchMedia(REDUCED_MOTION);
    const reload = () => setGeneration((count) => count + 1);
    setting.addEventListener("change", reload);
    return () => setting.removeEventListener("change", reload);
  }, []);

  const want = useCallback(
    (variant: PackVariant) => setFirstVariant((first) => first ?? variant),
    [],
  );

  const lend = useCallback(
    (next: PackStand | null) => {
      if (next) want(next.variant);
      setStand(next);
    },
    [want],
  );

  /** La scène habillée du bon sachet, ou `null` si la 3D n'est pas possible. */
  const dress = useCallback(async (variant: PackVariant) => {
    if (!canPlay3D()) return null;
    const loaded = (await sceneRef.current) ?? null;
    await loaded?.setVariant(variant);
    return loaded;
  }, []);

  /** Emmène la scène dans `screen` : depuis sa place, ou en y arrivant. */
  const takeOff = useCallback(
    (taken: PackScene, screen: HTMLElement, from: HTMLElement | null) => {
      flight.current = { from };
      setIsAway(true);
      screen.append(taken.canvas);
      fillScreen(taken, from);
      if (!from) taken.arrive();
    },
    [],
  );

  /** Ramène un sachet neuf à sa place, après le plein écran. */
  const comeBack = useCallback(() => {
    if (!flight.current) return;
    flight.current = null;
    setIsAway(false);
    void sceneRef.current?.then((taken) => {
      if (flight.current) return;
      taken?.canvas.remove();
      placeOnStand.current();
    });
  }, []);

  const skip = useCallback(
    () => void sceneRef.current?.then((playing) => playing?.skip()),
    [],
  );

  return {
    scene,
    standing,
    isAway,
    /** Au repos, quelqu'un voit-il le sachet ? */
    isWatched: standing !== null && !isAway && !isCovered,
    cover: setIsCovered,
    want,
    lend,
    dress,
    takeOff,
    comeBack,
    skip,
  };
}

/** `null` si la 3D n'est pas possible. */
async function loadScene(
  variant: PackVariant,
  cardBack: CosmeticIdOf<"card-back">,
  onLost: () => void,
): Promise<PackScene | null> {
  if (!canPlay3D()) return null;
  try {
    // L'image fixe du sachet est déjà là : three.js (≈ 130 Kio) et la mise en
    // place de la scène attendent que l'écran soit affiché et au calme.
    await afterPageIdle();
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

/** Garde le canvas autour du sachet quand sa place change de taille. */
function followBox(scene: PackScene, box: HTMLElement) {
  let size = "";
  const fit = () => {
    // Pendant l'ouverture, le canvas a quitté la page pour le plein écran.
    if (scene.canvas.parentElement !== box) return;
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
  const observer = new ResizeObserver(fit);
  observer.observe(box);
  window.addEventListener("resize", fit);
  return {
    stop: () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    },
    refit: () => {
      size = "";
      fit();
    },
  };
}

/** Étend le canvas à tout l'écran ; un sachet venu de sa place n'en bouge pas. */
function fillScreen(scene: PackScene, from: HTMLElement | null) {
  const { innerWidth: width, innerHeight: height } = window;
  const place =
    from?.getBoundingClientRect() ?? new DOMRect(0, 0, width, height);
  scene.canvas.style.cssText =
    "position:absolute;pointer-events:none;max-width:none;inset:0;width:100%;height:100%";
  scene.resize({
    width,
    height,
    pack: {
      x: place.left + place.width / 2,
      y: place.top + place.height / 2,
      height: place.height,
    },
  });
}
