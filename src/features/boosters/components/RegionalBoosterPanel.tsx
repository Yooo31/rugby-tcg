"use client";

import { MapPin } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { PendingLabel } from "@/components/ui/pending-label";
import { IngotAmount } from "@/components/ui/reward";
import {
  REGIONAL_BOOSTER_PRICE,
  regionalChoices,
  type Club,
  type RegionId,
  BOOSTER_SIZE,
} from "@/domain";

interface RegionalBoosterPanelProps {
  readonly clubs: readonly Club[];
  readonly ingots: number;
  readonly disabled: boolean;
  /** Payé, en attente du tirage : l'ouverture prend la suite. */
  readonly isPaying?: boolean;
  readonly onOpen: (region: RegionId) => void;
}

/** Booster régional : le joueur choisit sa région, paie en lingots, ouvre. */
export function RegionalBoosterPanel({
  clubs,
  ingots,
  disabled,
  isPaying = false,
  onOpen,
}: RegionalBoosterPanelProps) {
  const choices = regionalChoices(clubs);
  const [region, setRegion] = useState<RegionId | undefined>(choices[0]?.id);
  const selectId = useId();
  if (!region) return null;
  const canAfford = ingots >= REGIONAL_BOOSTER_PRICE;

  return (
    <section
      aria-labelledby="booster-regional"
      className="panel flex w-full flex-col gap-3 p-4 text-left"
    >
      <div className="flex items-center gap-2">
        <MapPin aria-hidden className="text-pitch size-5 shrink-0" />
        <h2 id="booster-regional" className="text-xl font-bold">
          Booster régional
        </h2>
      </div>
      <p className="text-chalk-muted text-sm text-pretty">
        {BOOSTER_SIZE} clubs de la région choisie, avec les probabilités
        habituelles.
      </p>
      <label htmlFor={selectId} className="sr-only">
        Région
      </label>
      <select
        id={selectId}
        value={region}
        onChange={(event) => setRegion(event.target.value as RegionId)}
        className="border-line-strong bg-surface-raised rounded-control min-h-11 border px-3 text-sm"
      >
        {choices.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.name} ({choice.clubs} clubs)
          </option>
        ))}
      </select>
      <Button
        variant="secondary"
        block
        disabled={disabled || !canAfford}
        aria-busy={isPaying}
        onClick={() => onOpen(region)}
      >
        {isPaying ? (
          <PendingLabel>Paiement…</PendingLabel>
        ) : (
          <>
            {/* Le nom accessible prolonge le texte visible, sans le contredire
            (règle axe label-content-name-mismatch). */}
            Ouvrir <span className="sr-only">un booster régional</span> ·{" "}
            <IngotAmount amount={REGIONAL_BOOSTER_PRICE} />
          </>
        )}
      </Button>
      {canAfford ? null : (
        <p className="text-chalk-muted text-xs">
          Il vous faut {REGIONAL_BOOSTER_PRICE} lingots.
        </p>
      )}
    </section>
  );
}
