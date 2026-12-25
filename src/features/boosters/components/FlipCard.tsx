"use client";

import { motion, useMotionValue, useTransform } from "motion/react";
import type { ReactNode } from "react";
import { CardBack } from "@/features/cards";

/** À cet angle, la carte est de profil : on échange le dos et la face. */
const EDGE_ON = 90;

interface FlipCardProps {
  /** Face de la carte ; sans elle, seul le dos est montré. */
  readonly face: ReactNode;
  readonly isTurned: boolean;
  /** En secondes. */
  readonly delay: number;
  readonly duration: number;
  /** Grossissement à mi-course : la carte s'avance en se retournant. */
  readonly bump: number;
  readonly onTurned?: () => void;
}

/**
 * Carte de dos qui se retourne. Le côté visible se déduit de l'angle, sans
 * `backface-visibility` : sur téléphone, le navigateur oublie parfois de cacher
 * la face au début du mouvement, et la carte se dévoile le temps d'un éclair.
 */
export function FlipCard({
  face,
  isTurned,
  delay,
  duration,
  bump,
  onTurned,
}: FlipCardProps) {
  const rotateY = useMotionValue(180);
  const faceOpacity = useTransform(rotateY, (angle) =>
    Math.abs(angle) < EDGE_ON ? 1 : 0,
  );
  const backOpacity = useTransform(faceOpacity, (opacity) => 1 - opacity);

  return (
    <motion.div
      className="relative aspect-5/7 will-change-transform"
      style={{ rotateY, transformPerspective: 1200 }}
      animate={
        isTurned
          ? { rotateY: 0, scale: [1, bump, 1] }
          : { rotateY: 180, scale: 1 }
      }
      transition={{ delay, duration, ease: "easeInOut" }}
      onAnimationComplete={() => {
        if (isTurned) onTurned?.();
      }}
    >
      {/* `will-change` : la face est dessinée d'avance, prête à apparaître. */}
      <motion.div
        className="absolute inset-0 will-change-[opacity]"
        style={{ opacity: faceOpacity }}
        aria-hidden={!isTurned}
        data-side="face"
      >
        {face}
      </motion.div>
      <motion.div
        className="absolute inset-0 rotate-y-180 will-change-[opacity]"
        style={{ opacity: backOpacity }}
        data-side="back"
      >
        <CardBack />
      </motion.div>
    </motion.div>
  );
}
