"use client";

import { useEffect, useRef, type RefObject } from "react";
import { PULL_EFFECTS, type BestPull } from "../lib/best-pull";
import { advanceBurst, createBurst, type Spark } from "../lib/spark-burst";

/** De petits éclats flous : inutile de dessiner plus fin. */
const MAX_PIXEL_RATIO = 1.5;
/** Taille d'un éclat, en part de la largeur de la carte. */
const SPARK_SIZE = 0.05;
/** Une image longue ne doit pas téléporter les éclats, en secondes. */
const MAX_STEP = 0.05;

/** Gerbe d'éclats en plein écran, partie de la carte ; jouée une fois. */
export function SparkBurst({
  pull,
  delayMs,
  cardRef,
}: {
  readonly pull: BestPull;
  /** Attente avant la gerbe : le milieu du retournement. */
  readonly delayMs: number;
  readonly cardRef: RefObject<HTMLElement | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || prefersReducedMotion()) return;
    let stop = () => {};
    const timer = setTimeout(() => {
      stop = playBurst(canvas, cardRef.current, pull);
    }, delayMs);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [pull, delayMs, cardRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 z-20 size-full"
    />
  );
}

function prefersReducedMotion(): boolean {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true
  );
}

/** Joue la gerbe jusqu'au dernier éclat ; renvoie de quoi l'interrompre. */
function playBurst(
  canvas: HTMLCanvasElement,
  origin: HTMLElement | null,
  pull: BestPull,
): () => void {
  const card = origin?.getBoundingClientRect();
  if (!card) return () => {};
  const { sparks: count, colorToken } = PULL_EFFECTS[pull];
  const color = getComputedStyle(canvas).getPropertyValue(colorToken);
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
  // Une fois pour toutes : redimensionner à chaque image coûte cher.
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  context.scale(ratio, ratio);
  context.globalCompositeOperation = "lighter";
  let sparks = createBurst(count, Math.random);
  let last = performance.now();
  let frame = 0;
  const draw = (now: number) => {
    sparks = advanceBurst(sparks, Math.min(MAX_STEP, (now - last) / 1000));
    last = now;
    paint(context, card, sparks, color);
    if (sparks.length > 0) frame = requestAnimationFrame(draw);
  };
  if (count > 0) frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}

function paint(
  context: CanvasRenderingContext2D,
  card: DOMRect,
  sparks: readonly Spark[],
  color: string,
) {
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  const radius = (card.width * SPARK_SIZE) / 2;
  for (const { x, y, life, span, isWhite } of sparks) {
    const cx = card.left + card.width * (0.5 + x);
    const cy = card.top + card.height * 0.5 + card.width * y;
    context.fillStyle = isWhite ? "white" : color;
    // Un cœur vif et un halo : moins coûteux qu'un flou.
    for (const [size, alpha] of [
      [1, 0.25],
      [0.45, 1],
    ]) {
      context.globalAlpha = (life / span) * alpha;
      context.beginPath();
      context.arc(cx, cy, radius * size, 0, Math.PI * 2);
      context.fill();
    }
  }
}
