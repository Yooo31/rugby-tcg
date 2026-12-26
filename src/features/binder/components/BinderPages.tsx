"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import styles from "./Binder.module.css";

/** Glissement à partir duquel une page se tourne, en pixels. */
const SWIPE_PX = 40;
const RING_COUNT = 5;

interface BinderPagesProps {
  readonly page: number;
  readonly pageCount: number;
  readonly renderPage: (page: number) => ReactNode;
  readonly onTurn: (direction: 1 | -1) => void;
}

/**
 * Pages reliées : seules la page ouverte et ses voisines sont montées, la
 * suivante dessous, la précédente repliée sur la gauche. Changer `page` suffit
 * à tourner : chaque page glisse vers sa nouvelle place.
 */
export function BinderPages({
  page,
  pageCount,
  renderPage,
  onTurn,
}: BinderPagesProps) {
  const start = useRef<{ readonly x: number; readonly y: number } | null>(null);
  const hasSwiped = useRef(false);
  const mounted = [page - 1, page, page + 1].filter(
    (index) => index >= 0 && index < pageCount,
  );

  const endSwipe = ({ clientX, clientY }: PointerEvent) => {
    if (!start.current) return;
    const dx = clientX - start.current.x;
    const dy = clientY - start.current.y;
    start.current = null;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy)) return;
    hasSwiped.current = true;
    onTurn(dx < 0 ? 1 : -1);
  };

  return (
    <div
      className={`${styles.cover} absolute inset-0`}
      onPointerDown={({ clientX, clientY }) => {
        start.current = { x: clientX, y: clientY };
        hasSwiped.current = false;
      }}
      onPointerUp={endSwipe}
      onPointerCancel={() => {
        start.current = null;
      }}
      // Tourner la page en partant d'une carte n'ouvre pas sa fiche.
      onClickCapture={(event) => {
        if (hasSwiped.current) event.stopPropagation();
        hasSwiped.current = false;
      }}
    >
      {mounted.map((index) => {
        const isOpen = index === page;
        return (
          <div
            key={index}
            data-place={isOpen ? "open" : index < page ? "turned" : "under"}
            aria-hidden={!isOpen}
            inert={!isOpen}
            // `bg-paper` : le contour de focus y prend sa couleur de papier.
            className={`${styles.leaf} bg-paper`}
            // La page tournée passe au-dessus de celle qu'elle découvre.
            style={{ zIndex: page + 1 - index + 1 }}
          >
            {renderPage(index)}
          </div>
        );
      })}
      <div className={styles.rings} aria-hidden>
        {Array.from({ length: RING_COUNT }, (_, index) => (
          <i key={index} />
        ))}
      </div>
    </div>
  );
}
