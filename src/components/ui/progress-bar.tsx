import { cn } from "@/lib/utils";

interface ProgressBarProps {
  /** Entre 0 et 1. */
  readonly ratio: number;
  readonly label: string;
  readonly complete?: boolean;
  /** Posée sur le papier crème d'un panneau, où le vert vif ne se voit pas. */
  readonly onPaper?: boolean;
  readonly className?: string;
}

/** Sur le crème, ni le vert vif ni l'or n'atteignent un contraste de 3:1. */
const FILL = {
  night: { partial: "bg-pitch", complete: "bg-gold" },
  paper: { partial: "bg-turf", complete: "bg-turf" },
} as const;

export function ProgressBar({
  ratio,
  label,
  complete = false,
  onPaper = false,
  className,
}: ProgressBarProps) {
  const percent = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn(
        "h-1.5 overflow-hidden rounded-full",
        onPaper ? "bg-ink/15" : "bg-white/8",
        className,
      )}
    >
      <div
        className={cn(
          "ease-out-expo h-full rounded-full transition-[width] duration-700",
          FILL[onPaper ? "paper" : "night"][complete ? "complete" : "partial"],
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
