import { Check, MapPin } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { PaperSheet } from "@/components/ui/paper-sheet";
import { ProgressBar } from "@/components/ui/progress-bar";
import { IngotAmount } from "@/components/ui/reward";
import {
  LOCAL_BOOSTER_PRICES,
  ownedClubIds,
  type LocalArea,
  type LocalAreaKind,
} from "@/domain";
import type { ReadyGame } from "@/features/game";
import { areaChoices } from "../lib/area-choices";

const KINDS: readonly {
  readonly kind: LocalAreaKind;
  readonly label: string;
}[] = [
  { kind: "region", label: "Région" },
  { kind: "department", label: "Département" },
];

interface AreaPickerProps {
  readonly game: ReadyGame;
  readonly area: LocalArea;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onPick: (area: LocalArea) => void;
}

/** Choix du territoire d'un booster local, avec l'avancement dans chacun. */
export function AreaPicker({
  game,
  area,
  isOpen,
  onClose,
  onPick,
}: AreaPickerProps) {
  const [kind, setKind] = useState<LocalAreaKind>(area.kind);
  const choices = useMemo(
    () => areaChoices(game.clubs, kind, ownedClubIds(game.collection)),
    [game.clubs, game.collection, kind],
  );

  return (
    <PaperSheet title="Quel territoire ?" isOpen={isOpen} onClose={onClose}>
      <div className="grid grid-cols-2 gap-2">
        {KINDS.map((entry) => (
          <Button
            key={entry.kind}
            variant={entry.kind === kind ? "primary" : "secondary"}
            aria-pressed={entry.kind === kind}
            onClick={() => setKind(entry.kind)}
            className="px-1 text-base"
          >
            {entry.label}{" "}
            <IngotAmount amount={LOCAL_BOOSTER_PRICES[entry.kind]} />
          </Button>
        ))}
      </div>
      <ul className="mt-3 grid gap-2">
        {choices.map(({ area: choice, name, owned, total }) => {
          const isCurrent = choice.kind === area.kind && choice.id === area.id;
          const Icon = isCurrent ? Check : MapPin;
          return (
            <li key={choice.id}>
              <button
                type="button"
                aria-pressed={isCurrent}
                onClick={() => {
                  onPick(choice);
                  onClose();
                }}
                className="bg-paper-tile shadow-key-paper flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 pt-2 pb-3 text-left"
              >
                <Icon aria-hidden className="size-6 shrink-0" />
                <span className="font-display min-w-0 flex-1 text-lg leading-tight font-bold">
                  {name}
                  {/* La jauge répète le nombre : inutile de la lire en plus. */}
                  <span aria-hidden>
                    <ProgressBar
                      ratio={owned / total}
                      label="Clubs collectionnés"
                      complete={owned === total}
                      onPaper
                      className="mt-1"
                    />
                  </span>
                </span>{" "}
                <span className="text-ink-muted shrink-0 text-sm tabular-nums">
                  {owned}/{total}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </PaperSheet>
  );
}
