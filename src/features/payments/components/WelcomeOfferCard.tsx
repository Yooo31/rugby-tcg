import { PaperSection } from "@/components/ui/paper-section";
import {
  VIP_MAX_FREE_BOOSTERS,
  VIP_MISSION_COUNT,
  WELCOME_OFFER,
} from "@/domain";
import { CheckoutButton } from "./CheckoutButton";

/**
 * Offre de bienvenue, une seule fois par compte : rien à montrer une fois
 * prise. Pas de promotion en plus : elle a déjà son petit prix.
 */
export function WelcomeOfferCard({
  isAvailable,
}: {
  readonly isAvailable: boolean;
}) {
  if (!isAvailable) return null;
  return (
    <PaperSection title={WELCOME_OFFER.label} aside="Une seule fois">
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-sm text-pretty">
          {WELCOME_OFFER.ingots} lingots et {WELCOME_OFFER.vipDays} jours de
          pass VIP : {VIP_MAX_FREE_BOOSTERS} boosters en réserve, un booster
          VIP, {VIP_MISSION_COUNT} missions de plus.
        </p>
        <CheckoutButton
          product={{ kind: "welcome", id: WELCOME_OFFER.id }}
          variant="primary"
          className="w-auto shrink-0"
        />
      </div>
    </PaperSection>
  );
}
