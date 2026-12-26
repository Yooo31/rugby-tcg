"use client";

import { MapPin } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { PendingLabel } from "@/components/ui/pending-label";
import { Chip } from "@/components/ui/chip";
import { IngotAmount } from "@/components/ui/reward";
import {
  BOOSTER_SIZE,
  LOCAL_BOOSTER_PRICES,
  localChoices,
  type Club,
  type LocalArea,
  type LocalAreaKind,
} from "@/domain";

interface LocalBoosterPanelProps {
  readonly clubs: readonly Club[];
  readonly ingots: number;
  readonly disabled: boolean;
  /** Payé, en attente du tirage : l'ouverture prend la suite. */
  readonly isPaying?: boolean;
  readonly onOpen: (area: LocalArea) => void;
}

/** Libellés d'un territoire : bascule, champ et nom accessible du bouton. */
const KINDS: readonly {
  readonly kind: LocalAreaKind;
  readonly label: string;
  readonly adjective: string;
}[] = [
  { kind: "region", label: "Région", adjective: "régional" },
  { kind: "department", label: "Département", adjective: "départemental" },
];

/**
 * Booster local : le joueur choisit une région ou un département, paie en
 * lingots et ouvre tout de suite.
 */
export function LocalBoosterPanel({
  clubs,
  ingots,
  disabled,
  isPaying = false,
  onOpen,
}: LocalBoosterPanelProps) {
  const [kind, setKind] = useState<LocalAreaKind>("region");
  const choices = localChoices(clubs, kind);
  const [selected, setSelected] = useState<
    Partial<Record<LocalAreaKind, string>>
  >({});
  const selectId = useId();
  const area =
    choices.find((choice) => choice.area.id === selected[kind])?.area ??
    choices[0]?.area;
  if (!area) return null;
  const price = LOCAL_BOOSTER_PRICES[kind];
  const canAfford = ingots >= price;
  const current = KINDS.find((entry) => entry.kind === kind) ?? KINDS[0];

  return (
    <section
      aria-labelledby="booster-local"
      className="panel flex w-full flex-col gap-3 p-4 text-left"
    >
      <div className="flex items-center gap-2">
        <MapPin aria-hidden className="text-pitch size-5 shrink-0" />
        <h2 id="booster-local" className="text-xl font-bold">
          Booster de chez vous
        </h2>
      </div>
      <p className="text-chalk-muted text-sm text-pretty">
        {BOOSTER_SIZE} clubs de la région ou du département choisi, avec les
        probabilités habituelles.
      </p>
      <div className="flex gap-2">
        {KINDS.map((entry) => (
          <Chip
            key={entry.kind}
            selected={entry.kind === kind}
            onClick={() => setKind(entry.kind)}
          >
            {entry.label}
          </Chip>
        ))}
      </div>
      <label htmlFor={selectId} className="sr-only">
        {current.label}
      </label>
      <select
        id={selectId}
        value={area.id}
        onChange={(event) =>
          setSelected((previous) => ({
            ...previous,
            [kind]: event.target.value,
          }))
        }
        className="border-line-strong bg-surface-raised rounded-control min-h-11 border px-3 text-sm"
      >
        {choices.map((choice) => (
          <option key={choice.area.id} value={choice.area.id}>
            {choice.name} ({choice.clubs} clubs)
          </option>
        ))}
      </select>
      <Button
        variant="secondary"
        block
        disabled={disabled || !canAfford}
        aria-busy={isPaying}
        onClick={() => onOpen(area)}
      >
        {isPaying ? (
          <PendingLabel>Paiement…</PendingLabel>
        ) : (
          <>
            {/* Le nom accessible prolonge le texte visible, sans le contredire
                (règle axe label-content-name-mismatch). */}
            Ouvrir{" "}
            <span className="sr-only">un booster {current.adjective}</span> ·{" "}
            <IngotAmount amount={price} />
          </>
        )}
      </Button>
      {canAfford ? null : (
        <p className="text-chalk-muted text-xs">
          Il vous faut {price} lingots.
        </p>
      )}
    </section>
  );
}
