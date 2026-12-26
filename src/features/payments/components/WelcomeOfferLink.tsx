import { Gem } from "lucide-react";
import Link from "next/link";
import { WELCOME_OFFER } from "@/domain";
import { cn } from "@/lib/utils";

/** Petit accès étiqueté à l'offre de bienvenue, qui n'est vendue qu'en boutique. */
export function WelcomeOfferLink({
  isAvailable,
  className,
}: {
  readonly isAvailable: boolean;
  readonly className?: string;
}) {
  if (!isAvailable) return null;
  return (
    <Link
      href="/boutique"
      aria-label={WELCOME_OFFER.label}
      className={cn("grid w-fit justify-items-center", className)}
    >
      <span className="bg-turf shadow-key-turf grid size-12 place-items-center rounded-full">
        <Gem aria-hidden className="size-6" />
      </span>
      <span className="bg-paper text-ink shadow-key-paper font-display -mt-1.5 rounded-lg px-1.5 pb-1 text-sm leading-tight font-bold">
        Bienvenue
      </span>
    </Link>
  );
}
