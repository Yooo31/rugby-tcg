import type { PulledCard } from "@/domain";
import { cn } from "@/lib/utils";

/** Étiquette de nouveauté d'une carte tirée ; rien pour un simple doublon. */
export function PulledCardBadge({
  card,
  isSmall = false,
}: {
  readonly card: PulledCard;
  /** Sous une petite carte du résumé : ne doit pas dépasser sa largeur. */
  readonly isSmall?: boolean;
}) {
  if (!card.isNewCard) return <span className="eyebrow">Doublon</span>;
  return (
    <span
      className={cn(
        "bg-gold text-night font-display rounded-full py-0.5 font-bold whitespace-nowrap uppercase",
        isSmall ? "px-1.5 text-xs" : "px-3 text-sm tracking-wider",
      )}
    >
      {card.isNewClub ? "Nouveau club" : "Nouvelle rareté"}
    </span>
  );
}
