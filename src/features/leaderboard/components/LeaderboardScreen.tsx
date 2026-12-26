"use client";

import { MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { EmptyState } from "@/components/ui/empty-state";
import {
  REGIONS,
  regionIdSchema,
  type Leaderboard,
  type LeaderboardEntry,
  type RegionId,
} from "@/domain";
import { gameErrorMessage, GameGate, type ReadyGame } from "@/features/game";
import { VipBadge } from "@/features/vip";
import { cn } from "@/lib/utils";

export function LeaderboardScreen() {
  return <GameGate>{(game) => <LeaderboardView game={game} />}</GameGate>;
}

type Loaded =
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly message: string }
  | { readonly status: "ready"; readonly board: Leaderboard };

const REGION_OPTIONS = Object.entries(REGIONS) as [RegionId, string][];

function LeaderboardView({ game }: { readonly game: ReadyGame }) {
  const [region, setRegion] = useState<RegionId | null>(null);
  // Le résultat garde la région demandée : un changement de filtre repasse en chargement.
  const [result, setResult] = useState<{
    readonly region: RegionId | null;
    readonly loaded: Loaded;
  } | null>(null);
  const { loadLeaderboard } = game;

  useEffect(() => {
    let isCurrent = true;
    loadLeaderboard(region)
      .then((board) => {
        if (isCurrent)
          setResult({ region, loaded: { status: "ready", board } });
      })
      .catch((error: unknown) => {
        if (isCurrent)
          setResult({
            region,
            loaded: { status: "error", message: gameErrorMessage(error) },
          });
      });
    return () => {
      isCurrent = false;
    };
  }, [loadLeaderboard, region]);

  const loaded: Loaded =
    result && result.region === region ? result.loaded : { status: "loading" };

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <ScreenHeader title="Classement" back="/club" />

      <div className="flex flex-wrap items-center gap-3">
        <label className="bg-hud focus-within:outline-pitch relative flex min-h-11 items-center gap-2 rounded-full pr-3 pl-4 text-sm font-medium transition focus-within:outline-2 hover:brightness-125">
          <MapPin aria-hidden className="size-4" />
          <span className="sr-only">Région des clubs</span>
          <select
            value={region ?? ""}
            onChange={(event) =>
              setRegion(
                regionIdSchema.safeParse(event.target.value).data ?? null,
              )
            }
            className="appearance-none self-stretch bg-transparent pr-1 outline-none"
          >
            <option value="" className="bg-surface">
              France entière
            </option>
            {REGION_OPTIONS.map(([id, name]) => (
              <option key={id} value={id} className="bg-surface">
                {name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm text-pretty">
          Clubs différents possédés
          {region ? `, clubs de la région ${REGIONS[region]}` : ""}.
        </p>
      </div>

      {loaded.status === "loading" ? (
        <div
          aria-busy="true"
          aria-label="Chargement"
          className="flex flex-col gap-2"
        >
          <div className="skeleton h-14" />
          <div className="skeleton h-14" />
          <div className="skeleton h-14" />
        </div>
      ) : loaded.status === "error" ? (
        <EmptyState title="Hors-jeu" description={loaded.message} />
      ) : (
        <Board board={loaded.board} />
      )}
    </div>
  );
}

function Board({ board }: { readonly board: Leaderboard }) {
  if (board.entries.length === 0) {
    return (
      <EmptyState
        title="Terrain vide"
        description="Personne n'est encore classé ici. Ouvrez des boosters pour prendre la tête."
      />
    );
  }
  const meIsListed = board.entries.some((entry) => entry.isMe);
  return (
    <div className="flex flex-col gap-2">
      <ol
        aria-label="Classement"
        className="grid grid-cols-3 items-end gap-x-2 gap-y-2"
      >
        {board.entries.map((entry, index) => {
          const step = PODIUM[index];
          const key = `${entry.rank}:${entry.username}`;
          return step ? (
            <PodiumStep key={key} entry={entry} step={step} />
          ) : (
            <Row key={key} entry={entry} />
          );
        })}
      </ol>
      {board.me && !meIsListed ? (
        <>
          <p aria-hidden className="text-center">
            ⋯
          </p>
          <ol aria-label="Votre place" className="grid">
            <Row entry={board.me} />
          </ol>
        </>
      ) : null}
      {!board.me ? (
        <p className="mt-2 text-center text-sm">
          Vous n&apos;êtes pas encore classé : il vous faut au moins un club.
        </p>
      ) : null}
    </div>
  );
}

interface Step {
  /** Le premier au centre, le deuxième à gauche, le troisième à droite. */
  readonly place: string;
  readonly block: string;
}

/** Les trois premiers de la liste ; à égalité, chacun garde son vrai rang. */
const PODIUM: readonly Step[] = [
  { place: "col-start-2", block: "bg-gold h-28" },
  { place: "col-start-1", block: "bg-rarity-common h-24" },
  { place: "col-start-3", block: "bg-wood-light h-20" },
];

function PlayerName({ entry }: { readonly entry: LeaderboardEntry }) {
  return (
    <>
      {entry.username}
      {entry.isMe ? <span> (vous)</span> : null}
    </>
  );
}

function ClubCount({ clubs }: { readonly clubs: number }) {
  return (
    <span className="font-display shrink-0 text-xl leading-none font-bold tabular-nums">
      {clubs}
      <span className="text-sm"> club{clubs > 1 ? "s" : ""}</span>
    </span>
  );
}

function PodiumStep({
  entry,
  step,
}: {
  readonly entry: LeaderboardEntry;
  readonly step: Step;
}) {
  return (
    <li
      aria-current={entry.isMe ? "true" : undefined}
      className={cn(
        "row-start-1 flex min-w-0 flex-col items-center gap-1.5 text-center",
        step.place,
      )}
    >
      {entry.isVip ? <VipBadge /> : null}
      <span className="line-clamp-2 max-w-full text-sm leading-tight font-semibold wrap-anywhere">
        <PlayerName entry={entry} />
      </span>
      <span
        className={cn(
          "text-night flex w-full flex-col items-center gap-1 rounded-t-2xl pt-2.5",
          step.block,
          entry.isMe && "ring-pitch ring-3",
        )}
      >
        <span className="font-display text-4xl leading-none font-extrabold tabular-nums">
          {entry.rank}
        </span>
        <ClubCount clubs={entry.clubs} />
      </span>
    </li>
  );
}

function Row({ entry }: { readonly entry: LeaderboardEntry }) {
  return (
    <li
      aria-current={entry.isMe ? "true" : undefined}
      className={cn(
        "bg-paper text-ink shadow-key-paper col-span-full flex min-h-12 items-center gap-3 rounded-2xl px-4 pb-1",
        entry.isMe && "ring-pitch ring-3",
      )}
    >
      <span className="font-display w-8 shrink-0 text-2xl font-bold tabular-nums">
        {entry.rank}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2 font-medium">
        <span className="truncate">
          <PlayerName entry={entry} />
        </span>
        {entry.isVip ? <VipBadge /> : null}
      </span>
      <ClubCount clubs={entry.clubs} />
    </li>
  );
}
