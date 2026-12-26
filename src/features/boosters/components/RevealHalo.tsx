import { motion } from "motion/react";
import { useLayoutEffect, useMemo, useRef } from "react";
import { PULL_EFFECTS, type BestPull } from "../lib/best-pull";
import {
  BACK_RAYS,
  drawLight,
  FRONT_RAYS,
  type LightLayer,
} from "../lib/halo-canvas";
import styles from "./RevealHalo.module.css";

/** Côté des canvas, en pixels : une lumière douce supporte l'agrandissement. */
const LIGHT_SIZE = 512;
const FRONT_RAYS_STRENGTH = 0.9;
const BACK_RAYS_STRENGTH = 0.55;

interface RevealHaloProps {
  readonly pull: BestPull;
  /** Force de la lumière, de 0 (éteinte) à 1. */
  readonly strength: number;
  /** Temps pour l'atteindre, en secondes. */
  readonly duration?: number;
  readonly delay?: number;
  /**
   * Sans la seconde couronne de rayons : des cartes volent par-dessus, et
   * chaque couche plein écran coûte des images à un téléphone.
   */
  readonly isLight?: boolean;
}

/** Halo et rayons à la couleur de la rareté, derrière la carte. */
export function RevealHalo({
  pull,
  strength,
  duration = 0.6,
  delay = 0,
  isLight = false,
}: RevealHaloProps) {
  const { colorToken, halo, rays } = PULL_EFFECTS[pull];
  const front = useMemo<LightLayer>(
    () => ({
      hasGlow: true,
      rays: rays > 0 ? FRONT_RAYS : null,
      raysStrength: rays * FRONT_RAYS_STRENGTH,
    }),
    [rays],
  );
  const back = useMemo<LightLayer>(
    () => ({
      hasGlow: false,
      rays: BACK_RAYS,
      raysStrength: rays * BACK_RAYS_STRENGTH,
    }),
    [rays],
  );
  const timing = { delay, duration };
  return (
    <motion.div
      aria-hidden
      className={styles.halo}
      // Le temps que les couches s'éteignent (`exit` ci-dessous).
      exit={{ transition: { duration: 0.3 } }}
    >
      <Light
        colorToken={colorToken}
        layer={front}
        opacity={strength * halo}
        timing={timing}
        className={rays > 0 ? styles.rays : undefined}
      />
      {rays > 0 ? (
        <Light
          colorToken={colorToken}
          layer={back}
          opacity={isLight ? 0 : strength * halo}
          timing={isLight ? { delay: 0, duration: 0.15 } : timing}
          className={styles.raysBack}
        />
      ) : null}
    </motion.div>
  );
}

/**
 * Le fondu est porté par chaque couche, pas par leur parent : un fondu de
 * groupe demanderait une image intermédiaire plus grande que l'écran.
 */
function Light({
  colorToken,
  layer,
  opacity,
  timing,
  className,
}: {
  readonly colorToken: string;
  readonly layer: LightLayer;
  readonly opacity: number;
  readonly timing: { readonly delay: number; readonly duration: number };
  readonly className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context) return;
    const color = getComputedStyle(context.canvas).getPropertyValue(colorToken);
    drawLight(context, color.trim(), layer);
  }, [colorToken, layer]);
  return (
    <motion.canvas
      ref={ref}
      width={LIGHT_SIZE}
      height={LIGHT_SIZE}
      className={className}
      initial={{ opacity: 0 }}
      animate={{ opacity }}
      // La lumière s'éteint avec la carte qui part, jamais d'un coup.
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
      transition={{ ...timing, ease: "easeOut" }}
    />
  );
}
