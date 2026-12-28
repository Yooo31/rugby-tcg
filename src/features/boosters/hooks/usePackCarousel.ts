import { useEffect, useEffectEvent, useRef, useState } from "react";

/** Glissement terminé : plus rien n'a bougé depuis ce délai, en millisecondes. */
const SETTLE_MS = 150;
/** Écart au centre qui ne se voit pas (arrondis du navigateur), en pixels. */
const CENTERED_PX = 1;
/** Taille et lumière perdues par un sachet voisin. */
const SIDE_SHRINK = 0.34;
const SIDE_SHADE = 0.5;

/**
 * Décalage des sachets, en sachets, posé par le serveur pour centrer le sachet
 * choisi avant que la rangée ne puisse défiler (variable CSS de la rangée).
 */
export const PACK_SHIFT = "--pack-shift";

/**
 * Taille et lumière d'un sachet à `distance` du centre (0 : au centre, 1 : un
 * voisin ou plus loin), en variables CSS lues par la rangée.
 */
export function packShade(distance: number) {
  const away = Math.min(1, distance);
  return {
    "--pack-scale": `${1 - away * SIDE_SHRINK}`,
    "--pack-light": `${1 - away * SIDE_SHADE}`,
  } as const;
}

/**
 * Rangée de sachets que l'on fait glisser : le plus proche du centre est
 * choisi. `isSettled` : la rangée est immobile, la 3D peut remplacer l'image.
 */
export function usePackCarousel(
  selected: number,
  onSelect: (index: number) => void,
) {
  const rowRef = useRef<HTMLDivElement>(null);
  /** Sachet visé par un toucher ou une flèche : les sachets survolés ne comptent pas. */
  const target = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [isSettled, setIsSettled] = useState(true);

  const centerOf = (index: number) => {
    const row = rowRef.current;
    const pack = row?.children[index];
    if (!row || !(pack instanceof HTMLElement)) return 0;
    return pack.offsetLeft + pack.offsetWidth / 2 - row.clientWidth / 2;
  };

  /** Rapetisse et assombrit chaque sachet selon sa distance au centre. */
  const shade = () => {
    const row = rowRef.current;
    if (!row) return;
    [...row.children].forEach((pack, index) => {
      if (!(pack instanceof HTMLElement)) return;
      const distance =
        Math.abs(centerOf(index) - row.scrollLeft) / (pack.offsetWidth || 1);
      for (const [name, value] of Object.entries(packShade(distance)))
        pack.style.setProperty(name, value);
    });
  };

  const placeAtSelected = useEffectEvent(() => {
    // La rangée défile désormais : le décalage d'avant le JavaScript s'efface.
    rowRef.current?.style.setProperty(PACK_SHIFT, "0");
    rowRef.current?.scrollTo?.({
      left: centerOf(selected),
      behavior: "instant",
    });
    shade();
  });

  // À l'arrivée, au retour sur l'écran (gardé en mémoire) et à chaque
  // changement de taille : le sachet choisi reste au centre.
  useEffect(() => {
    placeAtSelected();
    window.addEventListener("resize", placeAtSelected);
    return () => {
      window.removeEventListener("resize", placeAtSelected);
      clearTimeout(timer.current);
      setIsSettled(true);
    };
  }, []);

  /** Sachet le plus proche du centre, et de combien il en est loin. */
  const findNearest = () => {
    const row = rowRef.current;
    const gaps = [...(row?.children ?? [])].map((_, index) =>
      Math.abs(centerOf(index) - (row?.scrollLeft ?? 0)),
    );
    const gap = Math.min(...gaps);
    return { index: gaps.indexOf(gap), isCentered: gap <= CENTERED_PX };
  };

  const settleSoon = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      // Le doigt retient la rangée entre deux sachets : on attend encore.
      if (!findNearest().isCentered) return settleSoon();
      target.current = null;
      setIsSettled(true);
    }, SETTLE_MS);
  };

  const onScroll = () => {
    shade();
    const nearest = findNearest();
    if (nearest.index !== selected || !nearest.isCentered) setIsSettled(false);
    if (target.current === null && nearest.index !== selected)
      onSelect(nearest.index);
    settleSoon();
  };

  /** Amène un sachet au centre. */
  const goTo = (index: number) => {
    if (index === selected) return;
    target.current = index;
    onSelect(index);
    // En douceur, ou d'un coup en animations réduites (`globals.css`).
    rowRef.current?.scrollTo?.({ left: centerOf(index) });
  };

  /** Le doigt reprend la main sur un glissement automatique. */
  const onPointerDown = () => {
    target.current = null;
  };

  return {
    rowRef,
    isSettled,
    goTo,
    rowProps: { onScroll, onPointerDown },
  };
}
