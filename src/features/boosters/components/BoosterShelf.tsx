import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import {
  PACK_SHIFT,
  packShade,
  usePackCarousel,
} from "../hooks/usePackCarousel";
import type { PackVariant } from "../lib/pack-variant";
import { useIsOpening, usePackStand } from "./BoosterOpening";
import { BoosterPack } from "./BoosterPack";

/** Les sachets, de gauche à droite : le général au centre. */
const PACKS: readonly {
  readonly variant: PackVariant;
  readonly name: string;
}[] = [
  { variant: "regional", name: "Booster régional" },
  { variant: "general", name: "Booster général" },
  { variant: "vip", name: "Booster VIP" },
];

/** Le plus grand sachet qui tienne en hauteur, voisins visibles sur les bords. */
const PACK_SIZE = "h-[min(94cqh,calc(var(--pick)*1.63))] aspect-[6.9/12.1]";

interface BoosterShelfProps {
  readonly selected: PackVariant;
  readonly onSelect: (variant: PackVariant) => void;
  /** Rien à ouvrir pour l'instant : le sachet choisi s'éteint. */
  readonly isSpent: boolean;
  /** Un panneau est ouvert par-dessus. */
  readonly isCovered: boolean;
  /** Le sachet choisi est touché. */
  readonly onOpen: () => void;
}

/** Les trois sachets sous les projecteurs : on glisse, on touche, ou les flèches. */
export function BoosterShelf({
  selected,
  onSelect,
  isSpent,
  isCovered,
  onOpen,
}: BoosterShelfProps) {
  const isOpening = useIsOpening();
  const index = PACKS.findIndex(({ variant }) => variant === selected);
  // Rendue par le serveur, la rangée s'affiche avant le JavaScript, qui seul
  // sait la faire défiler : en attendant, les sachets sont décalés et ombrés
  // pour que le sachet choisi à l'arrivée soit déjà au centre.
  const [firstIndex] = useState(index);
  const { rowRef, isSettled, goTo, rowProps } = usePackCarousel(
    index,
    (next) => {
      const pack = PACKS[next];
      if (pack) onSelect(pack.variant);
    },
  );
  const { ref: standRef, isLive } = usePackStand({
    variant: selected,
    isSettled,
    isCovered,
  });

  const handleKey = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const packs = [...(rowRef.current?.querySelectorAll("button") ?? [])];
    // Le sachet qui a le clavier, même si la rangée glisse encore vers lui.
    const focused = packs.findIndex((pack) => pack === document.activeElement);
    const next = (focused < 0 ? index : focused) + step;
    if (!packs[next]) return;
    goTo(next);
    packs[next].focus({ preventScroll: true });
  };

  const touch = (position: number) => {
    if (position !== index) goTo(position);
    // En plein glissement, un toucher arrête la rangée : il n'ouvre rien.
    else if (isSettled) onOpen();
  };

  return (
    <div
      className="relative -mx-4 min-h-0 flex-1 [--pick:min(58cqw,21rem)] [container:shelf/size]"
      inert={isOpening}
    >
      <div
        ref={rowRef}
        role="group"
        aria-label="Choix du booster"
        onKeyDown={handleKey}
        // Fixé au premier rendu : le défilement le remet à zéro (`usePackCarousel`).
        style={{ [PACK_SHIFT]: -firstIndex } as CSSProperties}
        {...rowProps}
        className="flex h-full touch-pan-x snap-x snap-mandatory scrollbar-none overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-smooth px-[calc(50cqw-var(--pick)/2)]"
      >
        {PACKS.map(({ variant, name }, position) => (
          <div
            key={variant}
            className="grid h-full w-(--pick) shrink-0 snap-center place-items-center"
            // Fixé au premier rendu : ensuite, le défilement le tient à jour.
            style={packShade(Math.abs(position - firstIndex)) as CSSProperties}
          >
            <button
              type="button"
              aria-label={name}
              aria-pressed={variant === selected}
              onClick={() => touch(position)}
              style={{
                translate: `calc(var(--pick) * var(${PACK_SHIFT}, 0))`,
              }}
              className={cn(
                PACK_SIZE,
                "scale-(--pack-scale,1) brightness-(--pack-light,1) select-none",
              )}
            >
              <span
                className={cn(
                  "block",
                  isLive && variant === selected && "opacity-0",
                )}
              >
                <BoosterPack
                  variant={variant}
                  spent={isSpent && variant === selected}
                  // Premier élément visible de l'écran : il passe avant le reste.
                  fetchPriority={position === firstIndex ? "high" : undefined}
                />
              </span>
            </button>
          </div>
        ))}
      </div>
      {/* Hors de la rangée, qui couperait la scène : elle déborde du sachet. */}
      <div
        ref={standRef}
        aria-hidden
        // Repère des tests de bout en bout : la 3D est dessinée, à sa place.
        data-scene={isLive ? "live" : undefined}
        className={cn(
          PACK_SIZE,
          "pointer-events-none absolute top-1/2 left-1/2 -translate-1/2",
          !isLive && "invisible",
          isSpent && "brightness-50 grayscale-90",
        )}
      />
    </div>
  );
}
