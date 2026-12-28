"use client";

import { AnimatePresence } from "motion/react";
import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import { useHiddenTabs } from "@/components/layout/useHiddenTabs";
import { clubRegion } from "@/domain";
import { GameGate, type ReadyGame } from "@/features/game";
import { PanelButtons, type GamePanel } from "@/features/rewards";
import { useFeasts } from "../hooks/useFeasts";
import { useStoring } from "../hooks/useStoring";
import { areaOf, useVisit } from "../hooks/useVisit";
import { useVisitKeys } from "../hooks/useVisitKeys";
import {
  nextObjective,
  regionTerritories,
  type RegionTerritory,
} from "../lib/territories";
import { CardFlight } from "./CardFlight";
import { Feast } from "./Feast";
import { LocalBoosterAction } from "./LocalBoosterAction";
import { ObjectiveButton } from "./ObjectiveButton";
import { RegionSheet } from "./RegionSheet";
import { Stadium } from "./Stadium";

/**
 * Les contours pèsent lourd : ils ne se chargent qu'ici, une fois l'écran
 * ouvert, ni dans le HTML ni dans ce que les onglets préchargent.
 */
const FranceMap = dynamic(
  () => import("./FranceMap").then((module) => module.FranceMap),
  { ssr: false },
);

/** Le Tour : la France à conquérir, région par région. */
export function TourScreen() {
  return <GameGate>{(game) => <Tour game={game} />}</GameGate>;
}

function Tour({ game }: { readonly game: ReadyGame }) {
  const { albums, clubs } = game;
  const [panel, setPanel] = useState<GamePanel | null>(null);
  const visiting = useVisit();
  // Deux places : la fiche descend encore quand la fête s'ouvre.
  const [sheet, setSheet] = useState<HTMLElement | null>(null);
  const [feastFoot, setFeastFoot] = useState<HTMLElement | null>(null);
  const [isMapShown, setIsMapShown] = useState(false);

  const storing = useStoring(game);
  const { owned, isStoring } = storing;
  // Des cartes arrivent d'une ouverture : la France entière les accueille.
  const visit = isStoring ? null : visiting.visit;
  const feasts = useFeasts(
    game,
    [storing.isOpening, isStoring, visit, panel].some(Boolean),
  );
  const feast = feasts.next;

  const regions = useMemo(
    () => regionTerritories(albums, clubs, owned),
    [albums, clubs, owned],
  );
  const visited = regions.find(({ id }) => id === visit?.region);

  /** Les cartes sont à leur place ; toucher une région ou un panneau y mène aussi. */
  const finishStoring = () => {
    if (!isStoring) return;
    feasts.prepare(storing.cards);
    visiting.leave();
    storing.finish();
  };
  const showPanel = (next: GamePanel | null) => {
    finishStoring();
    setPanel(next);
  };
  const enter = (region: RegionTerritory, showsMissing?: boolean) => {
    finishStoring();
    visiting.enter(region, showsMissing);
  };
  useHiddenTabs(visit !== null);
  useVisitKeys(visit?.region ?? null, sheet, visiting.leave);
  const titleRef = useRef<HTMLHeadingElement>(null);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <h1 ref={titleRef} tabIndex={-1} className="sr-only">
        Le Tour
      </h1>
      <Stadium />
      <FranceMap
        regions={regions}
        region={feasts.region ?? visit?.region ?? null}
        department={visit?.department ?? null}
        cover={feastFoot ?? sheet}
        onRegion={(id) => {
          const region = regions.find((candidate) => candidate.id === id);
          if (region) enter(region);
        }}
        onDepartment={(code) => visited && visiting.toggle(visited, code)}
        onLeave={visiting.leave}
        onShown={() => setIsMapShown(true)}
      />
      {/* Ouvert depuis une région, un panneau se pose sur elle. */}
      {(visit || feast) && !panel ? null : (
        <PanelButtons
          game={game}
          open={panel}
          onOpenChange={showPanel}
          className="absolute bottom-26 left-3 z-10"
        />
      )}
      {visit || isStoring ? null : (
        <NextObjective
          game={game}
          regions={regions}
          owned={owned}
          onOpen={(region) => enter(region, true)}
        />
      )}
      <AnimatePresence>
        {visit && visited ? (
          <RegionSheet
            key="sheet"
            ref={setSheet}
            game={game}
            region={visited}
            department={visit.department}
            showsMissing={visit.showsMissing}
            onDepartment={(department) => visiting.change({ department })}
            onShowsMissing={(showsMissing) => visiting.change({ showsMissing })}
            onBack={visiting.leave}
            action={
              <LocalBoosterAction
                game={game}
                area={areaOf(visit)}
                onShowPanel={setPanel}
              />
            }
          />
        ) : null}
      </AnimatePresence>
      {isStoring ? (
        <CardFlight
          cards={storing.cards}
          clubsById={game.clubsById}
          isReady={isMapShown && !storing.isOpening}
          onLand={storing.land}
          onDone={finishStoring}
        />
      ) : null}
      {feast ? (
        <Feast
          key={feast.id}
          ref={setFeastFoot}
          game={game}
          album={feast}
          isLast={feasts.isLast}
          onClose={() => feasts.dismiss(feast)}
          fallbackRef={titleRef}
        />
      ) : null}
      <p role="status" className="sr-only">
        {storing.announcement}
      </p>
    </div>
  );
}

/** L'objectif du moment, tant qu'il reste une région à finir. */
function NextObjective({
  game,
  regions,
  owned,
  onOpen,
}: {
  readonly game: ReadyGame;
  readonly regions: readonly RegionTerritory[];
  readonly owned: ReadonlySet<string>;
  readonly onOpen: (region: RegionTerritory) => void;
}) {
  const objective = nextObjective(regions);
  if (!objective) return null;
  return (
    <ObjectiveButton
      objective={objective}
      club={game.clubs.find(
        (club) => !owned.has(club.id) && clubRegion(club) === objective.id,
      )}
      onOpen={() => onOpen(objective)}
    />
  );
}
