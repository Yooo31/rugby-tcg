import { ChevronRight } from "lucide-react";
import type { Club } from "@/domain";
import { ClubCrest } from "@/features/cards";
import { missingCount, type RegionTerritory } from "../lib/territories";

/** Le seul but proposé : la région la plus proche d'être au complet. */
export function ObjectiveButton({
  objective,
  club,
  onOpen,
}: {
  readonly objective: RegionTerritory;
  /** Un club qui y manque, montré par son blason. */
  readonly club: Club | undefined;
  readonly onOpen: () => void;
}) {
  const missing = missingCount(objective.progress);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="bg-paper text-ink shadow-key-paper rounded-panel absolute inset-x-3.5 bottom-6 z-10 mx-auto flex min-h-16 max-w-md items-center gap-3 px-3 pt-1.5 pb-2.5 text-left transition duration-100 active:translate-y-0.5"
    >
      {club ? (
        <span aria-hidden className="w-10 shrink-0">
          <ClubCrest club={club} />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="font-display block text-[1.3125rem] leading-tight font-extrabold">
          {objective.name} : encore {missing} club{missing > 1 ? "s" : ""}
        </span>{" "}
        <span className="text-ink-muted block text-sm">
          Votre prochain objectif
        </span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0" />
    </button>
  );
}
