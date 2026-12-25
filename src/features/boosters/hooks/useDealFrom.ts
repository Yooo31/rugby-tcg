import { useLayoutEffect, type RefObject } from "react";

const DEAL_MS = 520;
/** Décalage entre deux cartes distribuées. */
const STAGGER_MS = 55;
/** Départ vif, arrivée posée (`--ease-out-expo`, illisible ici en CSS). */
const EASING = "cubic-bezier(0.16, 1, 0.3, 1)";

/** Durée totale de la distribution de `count` cartes, en secondes. */
export function dealDuration(count: number): number {
  return (DEAL_MS + STAGGER_MS * (count - 1)) / 1000;
}

/**
 * Distribue les cartes de `listRef` (premier enfant de chaque élément) depuis
 * la pile (`pileRef`) jusqu'à leur place : le résumé prolonge la révélation.
 * `[data-full]` : la carte en grand, telle qu'on vient de la voir ; elle
 * s'efface pendant le trajet au profit de la version lisible en petit.
 */
export function useDealFrom(
  pileRef: RefObject<HTMLElement | null>,
  listRef: RefObject<HTMLElement | null>,
) {
  useLayoutEffect(() => {
    const pile = pileRef.current?.getBoundingClientRect();
    const list = listRef.current;
    if (!pile || !list || prefersReducedMotion()) return;
    const animations = [...list.children].flatMap((item, index) => {
      const card = item.firstElementChild;
      return card instanceof HTMLElement
        ? dealCard(card, pile, index * STAGGER_MS)
        : [];
    });
    return () => animations.forEach((animation) => animation.cancel());
  }, [pileRef, listRef]);
}

function dealCard(
  card: HTMLElement,
  pile: DOMRect,
  delay: number,
): Animation[] {
  // jsdom ne sait pas animer.
  if (!("animate" in card)) return [];
  const place = card.getBoundingClientRect();
  const x = pile.left + pile.width / 2 - (place.left + place.width / 2);
  const y = pile.top + pile.height / 2 - (place.top + place.height / 2);
  const scale = pile.width / place.width;
  const timing = { duration: DEAL_MS, delay, fill: "backwards" } as const;
  const flight = card.animate(
    [
      { transform: `translate(${x}px, ${y}px) scale(${scale})` },
      { transform: "none" },
    ],
    { ...timing, easing: EASING },
  );
  const full = card.querySelector<HTMLElement>("[data-full]");
  if (!full) return [flight];
  full.style.width = `${pile.width}px`;
  full.style.transform = `scale(${1 / scale})`;
  return [
    flight,
    // Échange bref, en plein mouvement : les deux dessins ne se lisent pas ensemble.
    full.animate(
      [
        { opacity: 1 },
        { opacity: 1, offset: 0.3 },
        { opacity: 0, offset: 0.5 },
        { opacity: 0 },
      ],
      timing,
    ),
  ];
}

function prefersReducedMotion(): boolean {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
}
