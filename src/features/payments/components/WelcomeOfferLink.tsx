import Link from "next/link";
import { WELCOME_OFFER } from "@/domain";
import { cn } from "@/lib/utils";
import { PriceTag } from "./PriceTag";

/** Étiquette de l'offre de bienvenue, accrochée au bord ; elle se vend en boutique. */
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
      className={cn(
        "bg-paper text-ink shadow-key-paper font-display rounded-r-control flex min-h-12 flex-col justify-center pt-0.5 pr-3 pb-1.5 pl-[max(0.75rem,env(safe-area-inset-left))] leading-none font-bold transition duration-100 active:translate-y-0.5",
        className,
      )}
    >
      <span>
        Offre <span className="sr-only">de bienvenue,</span>
      </span>{" "}
      <PriceTag
        product={{ kind: "welcome", id: WELCOME_OFFER.id }}
        promotion={null}
        className="text-xl leading-none font-extrabold"
      />
    </Link>
  );
}
