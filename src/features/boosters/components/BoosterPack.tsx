import Image from "next/image";
import { cn } from "@/lib/utils";
import {
  PACK_HEIGHT,
  PACK_WIDTH,
  packImage,
  type PackVariant,
} from "../lib/pack-variant";

/** Largeur de l'image du sachet, en pixels. */
const IMAGE_WIDTH = 460;

interface BoosterPackProps {
  readonly variant?: PackVariant;
  /** Sachet grisé : plus de booster disponible. */
  readonly spent?: boolean;
  readonly className?: string;
  /** Image la plus visible de l'écran au chargement : elle passe avant le reste. */
  readonly fetchPriority?: "high";
}

/** Image du sachet, décorative : le texte autour dit toujours ce qu'il est. */
export function BoosterPack({
  variant = "general",
  spent = false,
  className,
  fetchPriority,
}: BoosterPackProps) {
  return (
    <Image
      src={packImage(variant)}
      alt=""
      width={IMAGE_WIDTH}
      height={Math.round((IMAGE_WIDTH * PACK_HEIGHT) / PACK_WIDTH)}
      // Déjà au bon format et à la bonne taille : rien à recalculer.
      unoptimized
      loading="eager"
      fetchPriority={fetchPriority}
      className={cn(
        "h-auto w-full",
        spent && "brightness-50 grayscale-90",
        className,
      )}
    />
  );
}
