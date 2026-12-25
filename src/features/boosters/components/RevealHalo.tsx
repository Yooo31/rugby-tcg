import { motion } from "motion/react";
import type { CSSProperties } from "react";
import { PULL_EFFECTS, type BestPull } from "../lib/best-pull";
import styles from "./RevealHalo.module.css";

interface RevealHaloProps {
  readonly pull: BestPull;
  /** Force de la lumière, de 0 (éteinte) à 1. */
  readonly strength: number;
  /** Temps pour l'atteindre, en secondes. */
  readonly duration?: number;
  readonly delay?: number;
}

/** Halo et rayons à la couleur de la rareté, derrière la carte. */
export function RevealHalo({
  pull,
  strength,
  duration = 0.6,
  delay = 0,
}: RevealHaloProps) {
  const { colorToken, halo, rays } = PULL_EFFECTS[pull];
  return (
    <motion.div
      aria-hidden
      className={styles.halo}
      style={{ "--glow": `var(${colorToken})` } as CSSProperties}
      initial={{ opacity: 0 }}
      animate={{ opacity: strength * halo }}
      // La lumière s'éteint avec la carte qui part, jamais d'un coup.
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
      transition={{ delay, duration, ease: "easeOut" }}
    >
      <div className={styles.glow} />
      {rays > 0 ? (
        <>
          <div className={styles.rays} style={{ opacity: rays * 0.9 }} />
          <div className={styles.raysBack} style={{ opacity: rays * 0.55 }} />
        </>
      ) : null}
    </motion.div>
  );
}
