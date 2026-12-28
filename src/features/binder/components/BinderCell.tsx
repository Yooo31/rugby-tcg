import type { ReactNode } from "react";
import {
  CardSlot,
  ClubCard,
  SpecialCard,
  type CardDialogSelection,
} from "@/features/cards";
import type { BinderSlot } from "../lib/slots";

/** Un emplacement de la page : une carte à toucher, ou la place d'une manquante. */
export function BinderCell({
  slot,
  onSelect,
}: {
  readonly slot: BinderSlot;
  readonly onSelect: (selection: CardDialogSelection) => void;
}) {
  if (slot.kind === "missing") return <CardSlot club={slot.club} />;
  if (slot.kind === "special")
    return (
      <>
        <SpecialCard id={slot.id} />
        <Marks count={slot.count} isNew={slot.isNew} />
      </>
    );
  const { club, rarity, copies, count, isNew } = slot;
  return (
    <button
      type="button"
      onClick={() => onSelect({ club, rarity, copies })}
      className="relative block w-full text-left transition-transform duration-150 active:scale-96"
    >
      <ClubCard club={club} rarity={rarity} />
      <Marks count={count} isNew={isNew} />
    </button>
  );
}

/** Étiquettes sous la carte, sans cacher ses losanges : « Nouveau » à gauche, exemplaires à droite. */
function Marks({
  count,
  isNew,
}: {
  readonly count: number;
  readonly isNew: boolean;
}) {
  return (
    <>
      {isNew ? (
        <Mark
          text="Nouveau"
          spoken="nouvelle carte"
          className="bg-gold text-night left-0.5"
        />
      ) : null}
      {count > 1 ? (
        <Mark
          text={`×${count}`}
          spoken={`${count} exemplaires`}
          className="bg-night text-chalk border-line-strong -right-1 border tabular-nums"
        />
      ) : null}
    </>
  );
}

function Mark({
  text,
  spoken,
  className,
}: {
  readonly text: ReactNode;
  readonly spoken: string;
  readonly className: string;
}) {
  return (
    <>
      <span
        aria-hidden
        className={`font-display absolute top-full z-10 -mt-0.5 rounded-md px-1.5 text-sm leading-tight font-bold ${className}`}
      >
        {text}
      </span>
      <span className="sr-only">, {spoken}</span>
    </>
  );
}
