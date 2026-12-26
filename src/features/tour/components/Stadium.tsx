import { cn } from "@/lib/utils";
import styles from "./Tour.module.css";

/** Décor fixe du Tour : les tribunes autour, la pelouse éclairée au milieu. */
export function Stadium() {
  return (
    <div
      aria-hidden
      className={cn(
        // Même taille quand les onglets s'effacent : le décor ne saute pas.
        "absolute inset-x-0 top-0 bottom-[calc(var(--tabs-room)-var(--tabs-height))]",
        styles.stadium,
      )}
    >
      <svg className={`absolute inset-0 size-full ${styles.crowd}`}>
        <defs>
          <pattern
            id="tour-crowd"
            width="26"
            height="22"
            patternUnits="userSpaceOnUse"
          >
            <path d="M0 8h26v3H0zM0 19h26v3H0z" className="fill-night/20" />
            <g className="fill-stand">
              <circle cx="3" cy="4" r="2.4" />
              <circle cx="16" cy="4" r="2.4" />
              <circle cx="9.5" cy="15" r="2.4" />
            </g>
            <g className="fill-turf">
              <circle cx="9.5" cy="4" r="2.4" />
              <circle cx="22.5" cy="4" r="2.4" />
              <circle cx="16" cy="15" r="2.4" />
            </g>
            <circle cx="22.5" cy="15" r="2.4" className="fill-stand-warm" />
            <circle cx="3" cy="15" r="2.4" className="fill-paper/70" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#tour-crowd)" />
      </svg>
      <div className={`absolute inset-0 ${styles.field}`} />
    </div>
  );
}
