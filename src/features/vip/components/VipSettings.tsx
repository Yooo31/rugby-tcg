"use client";

import { RowLink } from "@/components/ui/row-link";
import { GameGate } from "@/features/game";
import { VIP_DATE_FORMAT } from "../lib/format";
import { VipBadge } from "./VipBadge";

/** Statut VIP, sur la page Compte, avec un lien vers le pass. */
export function VipSettings() {
  return (
    <GameGate fallback={<div className="skeleton h-12" />}>
      {({ vip }) => (
        <RowLink href="/vip">
          {vip.isActive ? <VipBadge /> : null}
          <span className="truncate">
            {vip.isActive && vip.until !== null
              ? `Jusqu'au ${VIP_DATE_FORMAT.format(vip.until)}`
              : "Découvrir le pass VIP"}
          </span>
        </RowLink>
      )}
    </GameGate>
  );
}
