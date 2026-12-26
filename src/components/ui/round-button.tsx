import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { CountBadge } from "./count-badge";

const ROUND =
  "bg-turf text-chalk shadow-key-turf active:shadow-key-turf-down relative grid size-12 shrink-0 place-items-center rounded-full transition duration-100 select-none hover:brightness-110 active:translate-y-0.5";

interface RoundButtonProps extends Omit<
  ComponentProps<"button">,
  "children" | "aria-label"
> {
  readonly icon: LucideIcon;
  /** Nom du bouton, seul texte lu. */
  readonly label: string;
  /** Éléments à récupérer : pastille, et nombre ajouté au nom. */
  readonly pending?: number;
}

/** Bouton rond du jeu : une icône, et ce qui attend derrière. */
export function RoundButton({
  icon: Icon,
  label,
  pending = 0,
  className,
  ...props
}: RoundButtonProps) {
  return (
    <button
      type="button"
      aria-label={pending > 0 ? `${label}, ${pending} à récupérer` : label}
      className={cn(ROUND, className)}
      {...props}
    >
      <Icon aria-hidden className="size-6" />
      <CountBadge count={pending} />
    </button>
  );
}

interface RoundLinkProps extends Omit<
  ComponentProps<typeof Link>,
  "children" | "aria-label"
> {
  readonly icon: LucideIcon;
  readonly label: string;
}

/** Lien qui a l'apparence du bouton rond (retour, réglages). */
export function RoundLink({
  icon: Icon,
  label,
  className,
  ...props
}: RoundLinkProps) {
  return (
    <Link aria-label={label} className={cn(ROUND, className)} {...props}>
      <Icon aria-hidden className="size-6" />
    </Link>
  );
}
