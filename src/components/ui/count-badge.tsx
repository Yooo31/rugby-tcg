import { cn } from "@/lib/utils";

/**
 * Pastille rouge au coin d'un bouton ou d'un onglet (parent en `relative`) ;
 * rien à zéro. Muette : le nombre se dit dans le nom du bouton.
 */
export function CountBadge({
  count,
  className,
}: {
  readonly count: number;
  readonly className?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden
      className={cn(
        "bg-alert font-display ring-tabs absolute -top-1 -right-1 grid h-5.5 min-w-5.5 place-items-center rounded-full px-1.5 text-sm leading-none font-bold text-white tabular-nums ring-2",
        className,
      )}
    >
      {count}
    </span>
  );
}
