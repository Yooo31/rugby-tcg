"use client";

import { useModalDialog } from "@/components/ui/use-modal-dialog";
import { X } from "lucide-react";
import { useState } from "react";
import {
  clubRegion,
  computePower,
  departmentName,
  getDivision,
  regionName,
  type Club,
  type ClubHoldings,
  type Rarity,
} from "@/domain";
import { ClubCard } from "./ClubCard";
import { FeatureCardButton } from "./FeaturedCard";
import { RarityPicker } from "./RarityPicker";
import { ShareCardButton } from "./ShareCardButton";

export interface CardDialogSelection {
  readonly club: Club;
  /** Rareté montrée à l'ouverture (elle doit être obtenue). */
  readonly rarity: Rarity;
  /** Exemplaires du club par rareté obtenue. */
  readonly copies: ClubHoldings["copies"];
}

interface CardDialogProps {
  /** Carte à montrer ; `null` ferme la fenêtre. */
  readonly selection: CardDialogSelection | null;
  readonly onClose: () => void;
}

/** Carte en grand, manipulable, avec la fiche du club. */
export function CardDialog({ selection, onClose }: CardDialogProps) {
  const dialogProps = useModalDialog(selection !== null, onClose);

  return (
    <dialog
      {...dialogProps}
      aria-label={selection ? `Carte ${selection.club.name}` : undefined}
      className="text-chalk m-auto w-full max-w-sm bg-transparent p-4 backdrop:bg-black/80 backdrop:backdrop-blur-sm"
    >
      {selection ? (
        // Nouvelle carte ouverte : la rareté choisie repart de celle demandée.
        <CardDetail
          key={`${selection.club.id}:${selection.rarity}`}
          selection={selection}
          onClose={onClose}
        />
      ) : null}
    </dialog>
  );
}

function CardDetail({
  selection,
  onClose,
}: {
  readonly selection: CardDialogSelection;
  readonly onClose: () => void;
}) {
  const { club, copies } = selection;
  const [rarity, setRarity] = useState(selection.rarity);

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Sur un petit écran, la carte laisse voir les actions sans défiler. */}
      <ClubCard
        club={club}
        rarity={rarity}
        interactive
        className="max-w-[min(18rem,29dvh)]"
      />
      <RarityPicker copies={copies} selected={rarity} onSelect={setRarity} />
      <div className="grid w-full gap-2.5">
        <FeatureCardButton card={{ clubId: club.id, rarity }} />
        <ShareCardButton club={club} rarity={rarity} />
      </div>
      <ClubFacts club={club} />
      <button
        type="button"
        onClick={onClose}
        className="border-line-strong bg-surface-raised hover:bg-surface-hover sticky bottom-0 grid size-12 shrink-0 place-items-center rounded-full border transition"
      >
        <X aria-hidden className="size-5" />
        <span className="sr-only">Fermer</span>
      </button>
    </div>
  );
}

function ClubFacts({ club }: { readonly club: Club }) {
  const facts = [
    ["Division", getDivision(club.division).label],
    ["Puissance", String(computePower(club))],
    ["Département", `${departmentName(club.department)} (${club.department})`],
    ["Région", regionName(clubRegion(club))],
  ] as const;

  return (
    <dl className="panel grid w-full grid-cols-2 gap-x-4 gap-y-3 p-4">
      {facts.map(([term, value]) => (
        <div key={term} className="min-w-0">
          <dt className="eyebrow">{term}</dt>
          <dd className="text-sm font-medium text-pretty break-words">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
