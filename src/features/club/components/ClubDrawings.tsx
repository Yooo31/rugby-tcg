import type { Club } from "@/domain";

/** Dessins du vestiaire, muets : le nom de chaque objet est porté par son bouton. */

const JERSEY_SHAPE =
  "M66 24L22 46 2 104l32 12 10-24v134h112V92l10 24 32-12-20-58-44-22c-8 14-60 14-68 0z";

/** Maillot cerclé aux couleurs du club, sur son cintre ; uni sans club. */
export function Jersey({
  colors,
  className,
}: {
  readonly colors: Club["colors"] | null;
  readonly className?: string;
}) {
  return (
    <svg viewBox="0 0 200 230" aria-hidden className={className}>
      <path
        d="M100 2c10 0 10 12 0 14v8M56 30l44-10 44 10"
        fill="none"
        stroke="var(--color-chalk-muted)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d={JERSEY_SHAPE} fill={colors?.primary ?? "var(--color-turf)"} />
      {/* Cercles limités au buste : ils ne débordent jamais du dessin. */}
      <path
        d="M44 92h112v24H44zM44 140h112v24H44zM44 188h112v24H44z"
        fill={colors?.secondary ?? "var(--color-turf-deep)"}
      />
      <path
        d="M44 92v134M156 92v134"
        stroke="var(--color-night)"
        strokeOpacity="0.3"
        strokeWidth="4"
      />
      <path
        d="M66 24c8 14 60 14 68 0l6 4c-10 20-70 20-80 0z"
        fill={colors?.tertiary ?? "var(--color-chalk)"}
      />
    </svg>
  );
}

/** Coupe de l'étagère : dorée une fois gagnée. */
export function Cup({
  isWon,
  className,
}: {
  readonly isWon: boolean;
  readonly className?: string;
}) {
  const metal = isWon ? "var(--color-gold)" : "var(--color-turf)";
  const shade = isWon ? "var(--color-gold-deep)" : "var(--color-turf-deep)";
  return (
    <svg viewBox="0 0 60 80" aria-hidden className={className}>
      <path
        d="M14 8H4c0 18 8 24 16 25M46 8h10c0 18-8 24-16 25"
        fill="none"
        stroke={shade}
        strokeWidth="5"
      />
      <path d="M12 4h36v22a18 18 0 01-36 0z" fill={metal} />
      <path
        d="M12 4h10v36A18 18 0 0112 26z"
        fill="var(--color-chalk)"
        opacity={isWon ? 0.45 : 0.1}
      />
      <path d="M26 42h8v14h-8z" fill={shade} />
      <path d="M16 56h28v8H16z" fill={metal} />
      <path d="M11 64h38v14H11z" fill="var(--color-wood-dark)" />
    </svg>
  );
}

/** Caisse en bois ; des cartes en dépassent s'il y a des doublons. */
export function Crate({
  isEmpty,
  className,
}: {
  readonly isEmpty: boolean;
  readonly className?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 100"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden
      className={className}
    >
      {isEmpty ? null : (
        <g stroke="var(--color-night)" strokeWidth="2">
          <rect
            x="22"
            y="14"
            width="34"
            height="48"
            rx="4"
            fill="var(--color-rarity-rare)"
            transform="rotate(-12 39 38)"
          />
          <rect
            x="44"
            y="6"
            width="34"
            height="48"
            rx="4"
            fill="var(--color-rarity-common)"
          />
          <rect
            x="66"
            y="14"
            width="34"
            height="48"
            rx="4"
            fill="var(--color-rarity-epic)"
            transform="rotate(12 83 38)"
          />
        </g>
      )}
      <path d="M6 46h108v54H6z" fill="var(--color-wood-dark)" />
      <path
        d="M6 46h108v12H6zM6 66h108v12H6zM6 86h108v12H6z"
        fill="var(--color-wood-light)"
      />
      <path d="M14 46h9v54h-9zM97 46h9v54h-9z" fill="var(--color-wood-dark)" />
    </svg>
  );
}
