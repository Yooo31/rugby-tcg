import {
  departmentsOfRegion,
  REGIONS,
  type DepartmentCode,
  type RegionId,
} from "@/domain";
import { DEPARTMENT_OUTLINES } from "../data/outlines";
import { outlineBox, type Box } from "./framing";

interface Point {
  readonly x: number;
  readonly y: number;
}

interface RegionShape {
  readonly id: RegionId;
  readonly departments: readonly DepartmentCode[];
  /** Contours de ses départements, mis bout à bout. */
  readonly outline: string;
  readonly box: Box;
  /** Centre du chiffre d'avancement. */
  readonly label: Point;
  /** Rayon à toucher, pour les régions plus petites qu'un doigt. */
  readonly touchRadius: number | null;
}

/** Le milieu du rectangle tombe parfois hors du cœur de la région : retouches à l'œil. */
const LABEL_SHIFTS: Partial<Record<RegionId, Point>> = {
  idf: { x: 0, y: -2 },
  bre: { x: 6, y: 0 },
  pac: { x: 6, y: 0 },
  hdf: { x: 0, y: 4 },
  nor: { x: 8, y: -2 },
};

/** Sur le plus petit téléphone (360 px), 40 unités font un rond de 44 px. */
const TOUCH_RADIUS = 40;

function shapeOf(id: RegionId): RegionShape {
  const departments = departmentsOfRegion(id);
  const outlines = departments.map((code) => DEPARTMENT_OUTLINES[code]);
  const box = outlineBox(outlines);
  const shift = LABEL_SHIFTS[id] ?? { x: 0, y: 0 };
  const isSmall = Math.min(box.width, box.height) < 2 * TOUCH_RADIUS;
  return {
    id,
    departments,
    outline: outlines.join(""),
    box,
    label: {
      x: box.x + box.width / 2 + shift.x,
      y: box.y + box.height / 2 + shift.y,
    },
    touchRadius: isSmall ? TOUCH_RADIUS : null,
  };
}

export const REGION_SHAPES: readonly RegionShape[] = (
  Object.keys(REGIONS) as RegionId[]
).map(shapeOf);

/** Toute la France d'un seul tracé : sa tranche de terre et ses bandes de tonte. */
export const FRANCE_OUTLINE = REGION_SHAPES.map(({ outline }) => outline).join(
  "",
);
