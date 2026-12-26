"use client";

import { useModalDialog } from "@/components/ui/use-modal-dialog";
import { X } from "lucide-react";
import { useState } from "react";
import { AsyncButton } from "@/components/ui/async-button";
import { Button } from "@/components/ui/button";
import { PaperSection } from "@/components/ui/paper-section";
import { IngotAmount } from "@/components/ui/reward";
import { RoundButton } from "@/components/ui/round-button";
import {
  COSMETIC_KINDS,
  cosmeticsOfKind,
  DEFAULT_COSMETICS,
  type Club,
  type Cosmetic,
  type CosmeticId,
  type CosmeticKind,
  type CosmeticUnlock,
} from "@/domain";
import { AlbumThemeSurface } from "@/features/binder";
import { CardBack, ClubCard } from "@/features/cards";
import type { ReadyGame } from "@/features/game";
import { cn } from "@/lib/utils";

export const COSMETIC_KIND_LABELS: Record<CosmeticKind, string> = {
  "card-back": "Dos de carte",
  "card-frame": "Cadres de carte",
  "album-theme": "Thèmes d'album",
};

/** Rayon ouvert : son nom court tient sur un petit téléphone. */
const TAB_LABELS: Record<CosmeticKind, string> = {
  "card-back": "Dos",
  "card-frame": "Cadres",
  "album-theme": "Thèmes",
};

function unlockLabel(unlock: CosmeticUnlock): string {
  switch (unlock.type) {
    case "streak":
      return `Offert pour ${unlock.days} jours de série`;
    case "albums":
      return unlock.count > 1
        ? `Offert pour ${unlock.count} albums terminés`
        : "Offert pour un album terminé";
  }
}

interface Purchase {
  readonly isPaying: boolean;
  readonly buy: (id: CosmeticId) => Promise<void>;
}

const KIND_HINTS: Record<CosmeticKind, string> = {
  "card-back": "Vu à l'ouverture de vos boosters.",
  "card-frame": "Autour de vos cartes, sans changer leur rareté.",
  "album-theme": "En tête de vos pages d'album.",
};

/** Section « Cosmétiques » de la boutique : aperçu, prix, achat et équipement. */
export function CosmeticShop({ game }: { readonly game: ReadyGame }) {
  // Club d'exemple pour l'aperçu des cadres : le premier du catalogue.
  const sample = game.clubs[0];
  /** Un achat à la fois, qu'il parte de la liste ou de l'aperçu. */
  const [isPaying, setIsPaying] = useState(false);
  const buy = async (id: CosmeticId) => {
    setIsPaying(true);
    try {
      await game.buyCosmetic(id);
    } finally {
      setIsPaying(false);
    }
  };
  const purchase: Purchase = { isPaying, buy };
  const [kind, setKind] = useState<CosmeticKind>(COSMETIC_KINDS[0]);
  const [previewed, setPreviewed] = useState<Cosmetic | null>(null);
  return (
    <PaperSection title="Cosmétiques" aside="Sans effet sur le jeu">
      <div className="grid grid-cols-3 gap-2">
        {COSMETIC_KINDS.map((entry) => (
          <Button
            key={entry}
            variant={entry === kind ? "primary" : "secondary"}
            aria-pressed={entry === kind}
            onClick={() => setKind(entry)}
            className="px-1 text-base"
          >
            {TAB_LABELS[entry]}
          </Button>
        ))}
      </div>
      <section key={kind} aria-label={COSMETIC_KIND_LABELS[kind]}>
        {/* Il glisse jusqu'aux bords du papier. `relative` : sans lui, les
              textes `sr-only` hors champ élargiraient la page. */}
        <ul className="relative -mx-4 flex snap-x scroll-px-4 scrollbar-none gap-3 overflow-x-auto overscroll-x-contain px-4">
          {cosmeticsOfKind(kind).map((cosmetic) => (
            <li key={cosmetic.id} className="w-34 shrink-0 snap-start">
              <CosmeticOffer
                cosmetic={cosmetic}
                game={game}
                purchase={purchase}
                sample={sample}
                onPreview={() => setPreviewed(cosmetic)}
              />
            </li>
          ))}
        </ul>
      </section>
      <CosmeticPreviewDialog
        cosmetic={previewed}
        game={game}
        purchase={purchase}
        sample={sample}
        onClose={() => setPreviewed(null)}
      />
    </PaperSection>
  );
}

/** Aperçu d'un cosmétique : en vignette dans la liste, en grand dans la fenêtre. */
function CosmeticPreview({
  cosmetic,
  sample,
  isLarge = false,
}: {
  readonly cosmetic: Cosmetic;
  readonly sample: Club | undefined;
  readonly isLarge?: boolean;
}) {
  const width = isLarge ? "w-56" : "w-20";
  switch (cosmetic.kind) {
    case "card-back":
      return <CardBack design={cosmetic.id} className={cn("mx-auto", width)} />;
    case "card-frame":
      return sample ? (
        <ClubCard
          club={sample}
          rarity="rare"
          frame={cosmetic.id}
          interactive={isLarge}
          className={cn("mx-auto", width)}
        />
      ) : null;
    case "album-theme":
      return (
        <AlbumThemeSurface
          theme={cosmetic.id}
          className={cn(
            "border-paper-line flex aspect-[5/7] items-end rounded-xl border text-left",
            // Sans thème, l'en-tête du classeur est en papier.
            cosmetic.id === DEFAULT_COSMETICS["album-theme"]
              ? "bg-paper text-ink"
              : "text-chalk",
            isLarge ? "w-56 p-5" : "w-20 p-2",
          )}
        >
          <p className={cn("font-bold", isLarge ? "text-3xl" : "text-base")}>
            Album
          </p>
        </AlbumThemeSurface>
      );
  }
}

/** Cosmétique en grand, avec son achat ou son équipement. */
function CosmeticPreviewDialog({
  cosmetic,
  game,
  purchase,
  sample,
  onClose,
}: {
  readonly cosmetic: Cosmetic | null;
  readonly game: ReadyGame;
  readonly purchase: Purchase;
  readonly sample: Club | undefined;
  readonly onClose: () => void;
}) {
  const dialogProps = useModalDialog(cosmetic !== null, onClose);

  return (
    <dialog
      {...dialogProps}
      aria-label={cosmetic ? `Aperçu : ${cosmetic.name}` : undefined}
      className="text-chalk m-auto w-full max-w-sm bg-transparent p-4 backdrop:bg-black/80 backdrop:backdrop-blur-sm"
    >
      {cosmetic ? (
        <div className="flex flex-col items-center gap-5">
          <CosmeticPreview cosmetic={cosmetic} sample={sample} isLarge />
          <div className="paper flex w-full flex-col gap-3 p-4">
            <div className="flex flex-col gap-1">
              <p className="text-ink-muted text-sm">
                {COSMETIC_KIND_LABELS[cosmetic.kind]}
              </p>
              <h3 className="text-2xl leading-tight font-bold normal-case">
                {cosmetic.name}
              </h3>
              <p className="text-sm text-pretty">
                {cosmetic.description} {KIND_HINTS[cosmetic.kind]}
              </p>
              <UnlockHint cosmetic={cosmetic} game={game} />
            </div>
            <CosmeticAction
              cosmetic={cosmetic}
              game={game}
              purchase={purchase}
            />
          </div>
          <RoundButton icon={X} label="Fermer" onClick={onClose} />
        </div>
      ) : null}
    </dialog>
  );
}

function UnlockHint({
  cosmetic,
  game,
}: {
  readonly cosmetic: Cosmetic;
  readonly game: ReadyGame;
}) {
  if (game.cosmetics.owned.includes(cosmetic.id) || !cosmetic.unlock)
    return null;
  return (
    <p className="text-ink-muted text-xs font-medium text-pretty">
      {unlockLabel(cosmetic.unlock)}
    </p>
  );
}

/** Équipé, à équiper, ou à acheter en lingots. */
function CosmeticAction({
  cosmetic,
  game,
  purchase,
}: {
  readonly cosmetic: Cosmetic;
  readonly game: ReadyGame;
  readonly purchase: Purchase;
}) {
  const isOwned = game.cosmetics.owned.includes(cosmetic.id);
  const isEquipped = game.cosmetics.equipped[cosmetic.kind] === cosmetic.id;
  if (isEquipped)
    return (
      <Button variant="secondary" block disabled>
        Équipé
      </Button>
    );
  if (isOwned)
    return (
      // `key` : après l'achat, un bouton neuf, sans l'état du précédent.
      <AsyncButton
        key="equip"
        variant="secondary"
        block
        onAction={() => game.equipCosmetic(cosmetic.id)}
        doneMessage={`${cosmetic.name} : équipé`}
      >
        Équiper
      </AsyncButton>
    );
  return (
    <AsyncButton
      key="buy"
      block
      onAction={() => purchase.buy(cosmetic.id)}
      pendingLabel="Paiement…"
      doneMessage={`Paiement validé : ${cosmetic.name} est à vous`}
      disabled={purchase.isPaying || game.ingots < cosmetic.ingots}
      aria-label={`Acheter ${cosmetic.name} pour ${cosmetic.ingots} lingots`}
      className="px-2"
    >
      <IngotAmount amount={cosmetic.ingots} />
    </AsyncButton>
  );
}

function CosmeticOffer({
  cosmetic,
  game,
  purchase,
  sample,
  onPreview,
}: {
  readonly cosmetic: Cosmetic;
  readonly game: ReadyGame;
  readonly purchase: Purchase;
  readonly sample: Club | undefined;
  readonly onPreview: () => void;
}) {
  return (
    <article
      aria-label={cosmetic.name}
      className="bg-paper-tile shadow-key-paper flex h-full flex-col gap-2 rounded-2xl p-2.5 pb-3.5 text-center"
    >
      <button
        type="button"
        onClick={onPreview}
        className="rounded-control mx-auto transition hover:scale-105 motion-reduce:transition-none motion-reduce:hover:scale-100"
      >
        <span aria-hidden className="pointer-events-none block">
          <CosmeticPreview cosmetic={cosmetic} sample={sample} />
        </span>
        <span className="sr-only">Voir en grand : {cosmetic.name}</span>
      </button>
      <p className="font-display text-lg leading-none font-bold">
        {cosmetic.name}
      </p>
      <UnlockHint cosmetic={cosmetic} game={game} />
      <div className="mt-auto">
        <CosmeticAction cosmetic={cosmetic} game={game} purchase={purchase} />
      </div>
    </article>
  );
}
