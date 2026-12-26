import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

interface ChipProps extends ComponentProps<"button"> {
  readonly selected: boolean;
}

/** Pastille à bascule, sur papier. */
export function Chip({ selected, className, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition duration-200",
        selected
          ? "border-turf bg-turf text-chalk"
          : "border-paper-line bg-paper-tile text-ink hover:border-ink-muted",
        className,
      )}
      {...props}
    />
  );
}
