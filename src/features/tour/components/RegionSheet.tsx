"use client";

import { ChevronLeft } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useId, useRef, type ReactNode, type Ref } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { RoundButton } from "@/components/ui/round-button";
import type { AlbumProgress, DepartmentCode } from "@/domain";
import type { ReadyGame } from "@/features/game";
import { cn } from "@/lib/utils";
import { missingCount, type RegionTerritory } from "../lib/territories";
import { TerritoryCards } from "./TerritoryCards";
import styles from "./Tour.module.css";

/** Durée et courbe de la montée, celles du zoom (`--ease-out-expo`). */
const RISE = { duration: 0.4, ease: [0.16, 1, 0.3, 1] } as const;

/** Hors de l'écran, ombre comprise. */
const LOWERED = "110%";

interface RegionSheetProps {
  readonly ref: Ref<HTMLElement>;
  readonly game: ReadyGame;
  readonly region: RegionTerritory;
  /** Département choisi ; `null` : toute la région. */
  readonly department: DepartmentCode | null;
  readonly showsMissing: boolean;
  readonly onDepartment: (code: DepartmentCode | null) => void;
  readonly onShowsMissing: (showsMissing: boolean) => void;
  readonly onBack: () => void;
  /** Action principale du territoire affiché (booster d'ici, #155), à côté du classeur. */
  readonly action?: ReactNode;
}

/**
 * Fiche d'une région : ses départements et ses cartes. Elle n'est pas modale :
 * la carte reste touchable au-dessus.
 */
export function RegionSheet({
  ref,
  game,
  region,
  department,
  showsMissing,
  onDepartment,
  onShowsMissing,
  onBack,
  action,
}: RegionSheetProps) {
  const titleId = useId();
  const shown =
    region.departments.find(({ code }) => code === department) ?? region;

  return (
    <motion.section
      ref={ref}
      aria-labelledby={titleId}
      initial={{ y: LOWERED }}
      animate={{ y: 0 }}
      exit={{ y: LOWERED }}
      transition={RISE}
      className="bg-paper text-ink rounded-t-sheet md:rounded-b-sheet absolute inset-x-0 bottom-0 z-20 flex max-h-full flex-col gap-2 overflow-x-hidden overflow-y-auto pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_-12px_var(--color-night)] md:right-[max(1rem,env(safe-area-inset-right))] md:bottom-[max(1rem,env(safe-area-inset-bottom))] md:left-auto md:w-md md:pb-3.5"
    >
      <header className="flex items-center gap-2.5 px-4">
        <RoundButton
          icon={ChevronLeft}
          label="Retour à la France"
          onClick={onBack}
        />
        <div aria-live="polite" className="min-w-0 flex-1">
          <h2
            id={titleId}
            className="text-[1.5625rem] leading-none font-extrabold normal-case"
          >
            {shown.name}
          </h2>
          <p className="text-ink-muted text-sm tabular-nums">
            {progressText(shown.progress)}
          </p>
        </div>
        <Button
          variant="secondary"
          className="min-h-11 px-3.5"
          onClick={() => onShowsMissing(!showsMissing)}
        >
          {showsMissing ? "Mes cartes" : "Manquants"}
        </Button>
      </header>
      <DepartmentPicker
        region={region}
        selected={department}
        onSelect={onDepartment}
      />
      <TerritoryCards
        // Autre territoire ou autre vue : la rangée repart du début.
        key={`${shown.albumId}:${showsMissing}`}
        game={game}
        albumId={shown.albumId}
        showsMissing={showsMissing}
      />
      <div
        className={cn(
          "grid gap-2.5 px-4",
          action ? "grid-cols-[auto_1fr]" : undefined,
        )}
      >
        <ButtonLink href={`/classeur/${shown.albumId}`} variant="secondary">
          Classeur
        </ButtonLink>
        {action}
      </div>
    </motion.section>
  );
}

function progressText(progress: AlbumProgress): string {
  if (progress.isComplete) return "Au complet !";
  return `${progress.owned} sur ${progress.total}, encore ${missingCount(progress)}`;
}

/** Les départements en boutons : les plus petits se touchent mal sur la carte. */
function DepartmentPicker({
  region,
  selected,
  onSelect,
}: {
  readonly region: RegionTerritory;
  readonly selected: DepartmentCode | null;
  readonly onSelect: (code: DepartmentCode | null) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);

  // Choisi sur la carte, le département peut être hors de vue dans la rangée.
  useEffect(() => {
    const row = rowRef.current;
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !chip) return;
    row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
  }, [selected]);

  return (
    <div
      ref={rowRef}
      role="group"
      aria-label="Départements"
      className={cn(styles.row, "shrink-0 gap-1.5 px-4 py-1")}
    >
      <TerritoryChip
        isSelected={selected === null}
        onClick={() => onSelect(null)}
      >
        Toute la région
      </TerritoryChip>
      {region.departments.map(({ code, name, progress }) => (
        <TerritoryChip
          key={code}
          isSelected={selected === code}
          onClick={() => onSelect(code)}
        >
          {name}{" "}
          <span className="text-sm font-semibold tabular-nums opacity-80">
            {progress.owned}/{progress.total}
          </span>
        </TerritoryChip>
      ))}
    </div>
  );
}

function TerritoryChip({
  isSelected,
  onClick,
  children,
}: {
  readonly isSelected: boolean;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onClick}
      className="font-display rounded-control bg-paper-tile aria-pressed:bg-ink aria-pressed:text-paper min-h-11 shrink-0 px-3.5 text-base font-bold whitespace-nowrap"
    >
      {children}
    </button>
  );
}
