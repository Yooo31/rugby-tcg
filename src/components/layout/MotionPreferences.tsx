"use client";

import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/**
 * Fait respecter le réglage système « réduire les animations » à toutes les
 * animations Motion. `LazyMotion` n'embarque que les animations du DOM (ni
 * glisser, ni mises en page animées) : les composants s'écrivent `m.div`,
 * jamais `motion.div`, ce que `strict` vérifie.
 */
export function MotionPreferences({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
