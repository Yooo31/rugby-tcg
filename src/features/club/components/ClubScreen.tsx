"use client";

import { BookOpen, Settings2 } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { CountBadge } from "@/components/ui/count-badge";
import { newCardsText } from "@/components/ui/new-cards";
import { PaperSheet } from "@/components/ui/paper-sheet";
import { RoundLink } from "@/components/ui/round-button";
import { duplicateCount, SEASON_TIERS, type SeasonProgress } from "@/domain";
import { useNewCards } from "@/features/cards";
import { RecycleDuplicates } from "@/features/collection";
import { GameGate, type ReadyGame } from "@/features/game";
import { cn } from "@/lib/utils";
import { useRank, type Rank } from "../hooks/useRank";
import { Crate, Cup } from "./ClubDrawings";
import styles from "./ClubScreen.module.css";
import { Locker } from "./Locker";

/** Mon club : le vestiaire du joueur, où chaque objet mène quelque part. */
export function ClubScreen() {
  return <GameGate>{(game) => <ClubHouse game={game} />}</GameGate>;
}

/** Objet du décor que l'on touche : il s'enfonce un peu. */
const OBJECT =
  "relative block transition-transform duration-100 active:scale-97";

function ClubHouse({ game }: { readonly game: ReadyGame }) {
  const { count: newCards } = useNewCards(game);

  return (
    <>
      <div aria-hidden className={cn(styles.walls, "absolute inset-0")} />
      <div
        aria-hidden
        className={cn(styles.bench, "absolute inset-x-0 bottom-0")}
      />
      <div className={cn(styles.scene, "relative mx-auto h-full max-w-md")}>
        <div className="flex h-full flex-col">
          <div className="flex items-start gap-3">
            <SeasonShelf progress={game.season} />
            <RoundLink icon={Settings2} href="/compte" label="Mon compte" />
          </div>
          <div className="mt-6 grid min-h-0 flex-1 grid-cols-[2fr_1fr] gap-4">
            <Locker game={game} />
            <div className="flex min-h-0 flex-col justify-between gap-6">
              <RankBoard rank={useRank(game)} />
              <DuplicatesCrate game={game} />
            </div>
          </div>
          {/* Même hauteur que le banc, dessiné derrière. */}
          <div className="flex h-24 shrink-0 items-center pt-3">
            <ButtonLink href="/classeur" size="lg" block className="relative">
              <BookOpen aria-hidden className="size-6" />
              Mon classeur
              {newCards > 0 ? (
                <>
                  {" "}
                  <span className="sr-only">{newCardsText(newCards)}</span>
                </>
              ) : null}
              <CountBadge count={newCards} />
            </ButtonLink>
          </div>
        </div>
      </div>
    </>
  );
}

/** Étiquette de papier fixée sous un objet. */
function Tag({ children }: { readonly children: ReactNode }) {
  return (
    <span className="bg-paper text-ink shadow-key-paper font-display absolute -bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-lg px-2.5 pt-0.5 pb-1.5 text-base leading-tight font-extrabold whitespace-nowrap tabular-nums">
      {children}
    </span>
  );
}

const CUPS = [1, 2, 3, 4, 5] as const;
const TIERS_PER_CUP = SEASON_TIERS / CUPS.length;

/** La première coupe récompense le premier palier, les autres un cinquième de saison. */
const isCupWon = (cup: number, tier: number) =>
  tier >= (cup === 1 ? 1 : cup * TIERS_PER_CUP);

function SeasonShelf({
  progress,
}: {
  readonly progress: SeasonProgress | null;
}) {
  const tier = progress?.tier ?? 0;
  const claimable =
    progress?.tiers.filter(
      ({ free, premium }) =>
        free.status === "claimable" || premium.status === "claimable",
    ).length ?? 0;
  return (
    <Link href="/saison" className={cn(OBJECT, styles.shelf, "min-w-0 flex-1")}>
      <span className="absolute inset-x-3 top-0 bottom-3 flex items-end justify-around">
        {CUPS.map((cup) => (
          <Cup
            key={cup}
            isWon={isCupWon(cup, tier)}
            // La coupe du milieu domine l'étagère.
            className={cn("w-auto", cup === 3 ? "h-full" : "h-5/6")}
          />
        ))}
      </span>
      <span
        className={cn(
          styles.plank,
          "absolute inset-x-0 bottom-0 h-3 rounded-sm shadow-lg",
        )}
      />
      <Tag>{progress ? `Saison · palier ${tier}` : "Hors saison"}</Tag>{" "}
      <span className="sr-only">
        {progress ? `sur ${SEASON_TIERS}` : null}
        {claimable > 0 ? `, ${claimable} à récupérer` : null}
      </span>
      <CountBadge count={claimable} className="top-0 right-0" />
    </Link>
  );
}

const ordinal = (rank: number) => `${rank}${rank === 1 ? "er" : "e"}`;

/** Ce que dit le tableau ; un tiret ne se lit pas à voix haute. */
function rankTexts(rank: Rank): {
  readonly place: string | null;
  readonly caption: string;
} {
  if (rank === "loading") return { place: null, caption: "chargement" };
  if (rank === "unavailable") return { place: null, caption: "indisponible" };
  if (rank === null) return { place: null, caption: "pas encore classé" };
  return { place: ordinal(rank), caption: "en France" };
}

function RankBoard({ rank }: { readonly rank: Rank }) {
  const { place, caption } = rankTexts(rank);
  return (
    <Link href="/classement" className={cn(OBJECT, "h-2/5 max-h-38 min-h-24")}>
      <Tag>Classement</Tag> <span className="sr-only">:</span>{" "}
      <span
        className={cn(
          styles.board,
          "font-display absolute inset-0 grid place-content-center rounded-md px-1 pb-2 text-center italic",
        )}
      >
        {place ? (
          <span className="text-gold-light text-4xl leading-none font-extrabold tabular-nums">
            {place}
          </span>
        ) : null}{" "}
        <span className="text-chalk text-base leading-tight">{caption}</span>
      </span>
    </Link>
  );
}

function DuplicatesCrate({ game }: { readonly game: ReadyGame }) {
  const [isOpen, setIsOpen] = useState(false);
  const duplicates = duplicateCount(game.collection);
  const text = `${duplicates} doublon${duplicates > 1 ? "s" : ""}`;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${text}, les recycler`}
        onClick={() => setIsOpen(true)}
        className={cn(OBJECT, "h-2/5 max-h-32 w-full")}
      >
        <Crate isEmpty={duplicates === 0} className="size-full" />
        <Tag>{text}</Tag>
      </button>
      <PaperSheet
        title="Recycler vos doublons"
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
      >
        <RecycleDuplicates game={game} />
      </PaperSheet>
    </>
  );
}
