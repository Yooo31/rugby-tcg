"use client";

import { useState } from "react";
import { AsyncButton } from "@/components/ui/async-button";
import { gainText, IngotAmount } from "@/components/ui/reward";
import {
  BOOSTER_OFFERS,
  canAfford,
  offerDiscountPercent,
  type BoosterOfferId,
} from "@/domain";
import type { ReadyGame } from "@/features/game";

/** Boutique : un booster ou un lot de dix, contre des lingots. */
export function BoosterOffers({
  game,
  disabled,
}: {
  readonly game: ReadyGame;
  readonly disabled: boolean;
}) {
  /** Un seul paiement à la fois : l'autre offre attend. */
  const [isPaying, setIsPaying] = useState(false);
  const buy = async (offerId: BoosterOfferId) => {
    setIsPaying(true);
    try {
      await game.buyBoosters(offerId);
    } finally {
      setIsPaying(false);
    }
  };
  const wallet = { ingots: game.ingots, bonusBoosters: game.boosters.bonus };

  return (
    <div className="grid w-full grid-cols-2 gap-2">
      {BOOSTER_OFFERS.map((offer) => {
        const discount = offerDiscountPercent(offer);
        return (
          <AsyncButton
            key={offer.id}
            variant="secondary"
            onAction={() => buy(offer.id)}
            pendingLabel="Paiement…"
            doneLabel="Validé"
            doneMessage={`Paiement validé : ${gainText({ ingots: 0, boosters: offer.boosters })}`}
            disabled={disabled || isPaying || !canAfford(wallet, offer)}
            className="relative min-h-16 flex-col gap-0.5 px-2"
          >
            <span className="text-base">
              +{offer.boosters} booster{offer.boosters > 1 ? "s" : ""}
            </span>
            <IngotAmount amount={offer.price} />
            {discount > 0 ? (
              <span className="bg-gold text-night absolute -top-2 right-2 rounded-full px-2 text-xs leading-5">
                −{discount} %
              </span>
            ) : null}
          </AsyncButton>
        );
      })}
    </div>
  );
}
