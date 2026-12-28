import { cn } from "@/lib/utils";
import styles from "./StadiumBackdrop.module.css";

/** Décor du stade de nuit. `isDimmed` : le plein écran, éteint autour des cartes. */
export function StadiumBackdrop({
  isDimmed = false,
}: {
  readonly isDimmed?: boolean;
}) {
  return (
    <div
      aria-hidden
      className={cn(styles.stadium, isDimmed && styles.dimmed)}
    />
  );
}
