"use client";

import { AnimatePresence } from "motion/react";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useHiddenTabs } from "@/components/layout/useHiddenTabs";
import {
  clubRegion,
  ownedClubIds,
  type DepartmentCode,
  type RegionId,
} from "@/domain";
import { GameGate, type ReadyGame } from "@/features/game";
import { PanelButtons, type GamePanel } from "@/features/rewards";
import { useVisitKeys } from "../hooks/useVisitKeys";
import { nextObjective, regionTerritories } from "../lib/territories";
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

/** Région ouverte sur la carte, et ce que sa fiche montre. */
interface Visit {
  readonly region: RegionId;
  readonly department: DepartmentCode | null;
  readonly showsMissing: boolean;
}

function Tour({ game }: { readonly game: ReadyGame }) {
  const { albums, clubs, collection } = game;
  const [panel, setPanel] = useState<GamePanel | null>(null);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [sheet, setSheet] = useState<HTMLElement | null>(null);

  const owned = useMemo(() => ownedClubIds(collection), [collection]);
  const regions = useMemo(
    () => regionTerritories(albums, clubs, owned),
    [albums, clubs, owned],
  );
  const objective = nextObjective(regions);
  const visited = regions.find(({ id }) => id === visit?.region);

  const open = (id: RegionId) => {
    const region = regions.find((candidate) => candidate.id === id);
    if (!region) return;
    setVisit({
      region: id,
      department: null,
      // Rien à montrer encore : autant dire quoi chercher.
      showsMissing: region.progress.owned === 0,
    });
  };
  const leave = () => setVisit(null);
  useHiddenTabs(visit !== null);
  useVisitKeys(visit?.region ?? null, sheet, leave);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <h1 className="sr-only">Le Tour</h1>
      <Stadium />
      <FranceMap
        regions={regions}
        region={visit?.region ?? null}
        department={visit?.department ?? null}
        cover={sheet}
        onRegion={open}
        onDepartment={(code) => {
          // Un département sans club n'a rien à montrer.
          if (!visited?.departments.some((known) => known.code === code))
            return;
          setVisit(
            (last) =>
              last && {
                ...last,
                department: last.department === code ? null : code,
              },
          );
        }}
        onLeave={leave}
      />
      {visit ? null : (
        <>
          <PanelButtons
            game={game}
            open={panel}
            onOpenChange={setPanel}
            className="absolute bottom-26 left-3 z-10"
          />
          {objective ? (
            <ObjectiveButton
              objective={objective}
              club={clubs.find(
                (club) =>
                  !owned.has(club.id) && clubRegion(club) === objective.id,
              )}
              onOpen={() =>
                setVisit({
                  region: objective.id,
                  department: null,
                  showsMissing: true,
                })
              }
            />
          ) : null}
        </>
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
            onDepartment={(department) => setVisit({ ...visit, department })}
            onShowsMissing={(showsMissing) =>
              setVisit({ ...visit, showsMissing })
            }
            onBack={leave}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
