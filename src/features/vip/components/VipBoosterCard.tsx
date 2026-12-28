"use client";

import { ButtonLink } from "@/components/ui/button";
import { PaperSection } from "@/components/ui/paper-section";
import { VIP_BOOSTER_INTERVAL_HOURS, type VipStatus } from "@/domain";
import { NextBoosterCountdown } from "@/features/boosters";

interface VipBoosterCardProps {
  readonly vip: VipStatus;
  /** Le booster VIP vient d'arriver : relire l'état du joueur. */
  readonly onReady: () => void;
}

/** Booster VIP du joueur (toutes les `VIP_BOOSTER_INTERVAL_HOURS` heures) : rien à montrer hors VIP. */
export function VipBoosterCard({ vip, onReady }: VipBoosterCardProps) {
  if (!vip.isActive) return null;
  return (
    <PaperSection title="Booster VIP">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-pretty">
          Aucune carte commune, au moins une épique. Un toutes les{" "}
          {VIP_BOOSTER_INTERVAL_HOURS} heures.
        </p>
        {vip.booster.status === "ready" ? (
          <ButtonLink href="/">Ouvrir</ButtonLink>
        ) : (
          <NextBoosterCountdown
            nextFreeAt={vip.booster.readyAt}
            onElapsed={onReady}
            className="text-xl"
          />
        )}
      </div>
    </PaperSection>
  );
}
