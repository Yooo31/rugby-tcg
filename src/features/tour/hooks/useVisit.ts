"use client";

import { useState } from "react";
import type { DepartmentCode, LocalArea, RegionId } from "@/domain";
import type { RegionTerritory } from "../lib/territories";

/** Région ouverte sur la carte, et ce que sa fiche montre. */
interface Visit {
  readonly region: RegionId;
  readonly department: DepartmentCode | null;
  readonly showsMissing: boolean;
}

/** Territoire affiché par la fiche. */
export const areaOf = ({ region, department }: Visit): LocalArea =>
  department
    ? { kind: "department", id: department }
    : { kind: "region", id: region };

/** La région que le joueur visite, d'une fiche à l'autre. */
export function useVisit() {
  const [visit, setVisit] = useState<Visit | null>(null);
  const change = (next: Partial<Visit>) =>
    setVisit((last) => last && { ...last, ...next });

  return {
    visit,
    change,
    enter: ({ id, progress }: RegionTerritory, showsMissing = false) =>
      setVisit({
        region: id,
        department: null,
        // Rien à montrer encore : autant dire quoi chercher.
        showsMissing: showsMissing || progress.owned === 0,
      }),
    leave: () => setVisit(null),
    /** Département touché sur la carte : choisi, ou relâché s'il l'était. */
    toggle: ({ departments }: RegionTerritory, code: DepartmentCode) => {
      // Un département sans club n'a rien à montrer.
      if (!departments.some((known) => known.code === code)) return;
      change({ department: visit?.department === code ? null : code });
    },
  };
}
