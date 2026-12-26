"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import type { DepartmentCode, RegionId } from "@/domain";
import { DEPARTMENT_OUTLINES } from "../data/outlines";
import { MAP_VIEW, openArea, zoomOn, type Box } from "../lib/framing";
import { FRANCE_OUTLINE, REGION_SHAPES } from "../lib/geography";
import {
  fieldShade,
  missingCount,
  type FieldShade,
  type RegionTerritory,
} from "../lib/territories";
import styles from "./Tour.module.css";

/** Motifs du dessin, passés en variables à la feuille de style (une CSS ne vise pas un `id` d'ici). */
const PATTERNS = {
  "--empty": "url(#tour-empty)",
  "--mow": "url(#tour-mow)",
} as CSSProperties;

/** Clubs manquants à partir desquels le chiffre d'une région passe à l'or. */
const NEAR_END = 2;

const VIEW_BOX = `${MAP_VIEW.x} ${MAP_VIEW.y} ${MAP_VIEW.width} ${MAP_VIEW.height}`;

interface FranceMapProps {
  readonly regions: readonly RegionTerritory[];
  /** Région cadrée ; `null` : toute la France. */
  readonly region: RegionId | null;
  /** Département souligné dans la région cadrée. */
  readonly department: DepartmentCode | null;
  /** Ce qui recouvre la carte : la région se cadre dans la place qu'il laisse. */
  readonly cover: HTMLElement | null;
  readonly onRegion: (id: RegionId) => void;
  readonly onDepartment: (code: DepartmentCode) => void;
  /** Toucher hors de la région cadrée. */
  readonly onLeave: () => void;
  /** Les contours sont chargés : la carte est à l'écran. */
  readonly onShown: () => void;
}

/** La carte de France : une région touchée se cadre, puis ses départements répondent. */
export function FranceMap({
  regions,
  region,
  department,
  cover,
  onRegion,
  onDepartment,
  onLeave,
  onShown,
}: FranceMapProps) {
  const show = useEffectEvent(onShown);
  useEffect(() => show(), []);
  const { frameRef, mapRef } = useZoom(region, cover);
  const [focused, setFocused] = useState<RegionId | null>(null);
  const focusedShape = REGION_SHAPES.find(({ id }) => id === focused);

  const onClick = (event: MouseEvent) => {
    const hit = hitOf(event.target as Element);
    if (region === null) {
      if (hit.region) onRegion(hit.region);
    } else if (hit.region !== region) onLeave();
    else if (hit.department) onDepartment(hit.department);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const hit = hitOf(event.target as Element);
    if (!hit.region) return;
    event.preventDefault();
    onRegion(hit.region);
  };

  return (
    <div
      ref={frameRef}
      onClick={onClick}
      className="absolute inset-x-0 top-(--hud-height) bottom-[calc(6rem+var(--tabs-room)-var(--tabs-height))] touch-manipulation"
    >
      <svg
        ref={mapRef}
        viewBox={VIEW_BOX}
        role="group"
        aria-label="Carte de France"
        // Région ouverte : sa fiche porte les mêmes commandes, en boutons.
        aria-hidden={region !== null}
        data-zoomed={region === null ? undefined : ""}
        onKeyDown={onKeyDown}
        onFocus={(event) => setFocused(hitOf(event.target).region ?? null)}
        onBlur={() => setFocused(null)}
        className={`size-full overflow-visible ${styles.map}`}
        style={PATTERNS}
      >
        <Patterns />
        <path
          d={FRANCE_OUTLINE}
          transform="translate(10 30)"
          className={styles.shadow}
        />
        <path
          d={FRANCE_OUTLINE}
          transform="translate(0 15)"
          className={styles.soil}
        />
        <path
          d={FRANCE_OUTLINE}
          transform="translate(0 7)"
          className={styles.turfEdge}
        />
        {inDrawingOrder(region).map((shape) => (
          <Region
            key={shape.id}
            shape={shape}
            territory={regions.find(({ id }) => id === shape.id)}
            isSelected={shape.id === region}
            isReachable={region === null}
          />
        ))}
        <path d={FRANCE_OUTLINE} className={styles.mow} />
        {focusedShape ? (
          <path d={focusedShape.outline} className={styles.focus} />
        ) : null}
        {department ? (
          <path d={DEPARTMENT_OUTLINES[department]} className={styles.picked} />
        ) : null}
        <g aria-hidden>
          {REGION_SHAPES.map((shape) => (
            <RegionLabel
              key={shape.id}
              shape={shape}
              territory={regions.find(({ id }) => id === shape.id)}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}

/**
 * Cadre la région en posant une `transform` sur le dessin : React ne rend rien
 * pendant le zoom, la transition CSS fait le mouvement.
 */
function useZoom(region: RegionId | null, cover: HTMLElement | null) {
  const frameRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const map = mapRef.current;
    const target = REGION_SHAPES.find(({ id }) => id === region)?.box;
    if (!frame || !map) return;
    if (!target) {
      map.style.transform = "";
      return;
    }
    const zoom = () => {
      const place = boxOf(frame);
      const free = openArea(place, cover && boxOf(cover));
      const { x, y, scale } = zoomOn(target, place, free);
      map.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    };
    // L'écran tourne, la fiche change de hauteur : on recadre.
    const observer = new ResizeObserver(zoom);
    observer.observe(frame);
    if (cover) observer.observe(cover);
    return () => observer.disconnect();
  }, [region, cover]);

  return { frameRef, mapRef };
}

/** La région cadrée se dessine en dernier : ses voisines ne mordent pas sur son liseré. */
const inDrawingOrder = (region: RegionId | null) =>
  REGION_SHAPES.toSorted(
    (a, b) => Number(a.id === region) - Number(b.id === region),
  );

/** Place dans l'écran, sans les `transform` en cours (la fiche qui monte). */
const boxOf = (element: HTMLElement): Box => ({
  x: element.offsetLeft,
  y: element.offsetTop,
  width: element.offsetWidth,
  height: element.offsetHeight,
});

/** Territoire dessiné sous le doigt. */
function hitOf(target: Element) {
  const regionId = target.closest("[data-region]")?.getAttribute("data-region");
  const shape = REGION_SHAPES.find(({ id }) => id === regionId);
  const code = target.getAttribute("data-department");
  return {
    region: shape?.id,
    department: shape?.departments.find((candidate) => candidate === code),
  };
}

function Patterns() {
  return (
    <defs>
      <pattern
        id="tour-empty"
        width="7"
        height="7"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="7" height="7" className="fill-field-dark" />
        <rect width="3" height="7" className="fill-chalk/20" />
      </pattern>
      <pattern
        id="tour-mow"
        width="44"
        height="44"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(18)"
      >
        <rect width="22" height="44" className="fill-white/9" />
      </pattern>
    </defs>
  );
}

type Shape = (typeof REGION_SHAPES)[number];

function Region({
  shape,
  territory,
  isSelected,
  isReachable,
}: {
  readonly shape: Shape;
  readonly territory: RegionTerritory | undefined;
  readonly isSelected: boolean;
  readonly isReachable: boolean;
}) {
  const shadeOf = (code: DepartmentCode): FieldShade => {
    // De loin, la région s'éclaire d'un bloc ; de près, chaque département.
    const shown = isSelected
      ? territory?.departments.find((candidate) => candidate.code === code)
      : territory;
    return shown ? fieldShade(shown.progress) : "empty";
  };

  return (
    <g
      role="button"
      tabIndex={isReachable ? 0 : -1}
      aria-label={territory ? regionLabel(territory) : undefined}
      data-region={shape.id}
      data-selected={isSelected ? "" : undefined}
      className={styles.region}
    >
      <path d={shape.outline} className={styles.edge} />
      {shape.departments.map((code) => (
        <path
          key={code}
          d={DEPARTMENT_OUTLINES[code]}
          data-department={code}
          data-shade={shadeOf(code)}
          className={styles.department}
        />
      ))}
      {shape.touchRadius ? (
        <circle
          cx={shape.label.x}
          cy={shape.label.y}
          r={shape.touchRadius}
          className={styles.touch}
        />
      ) : null}
    </g>
  );
}

function regionLabel({ name, progress }: RegionTerritory): string {
  const { owned, total, isComplete } = progress;
  const count = `${owned} club${owned > 1 ? "s" : ""} sur ${total}`;
  return isComplete ? `${name}, au complet, ${count}` : `${name}, ${count}`;
}

/** Écart entre l'étoile d'une région au complet et son chiffre. */
const STAR_OFFSET = 22;

function RegionLabel({
  shape,
  territory,
}: {
  readonly shape: Shape;
  readonly territory: RegionTerritory | undefined;
}) {
  if (!territory) return null;
  const { progress } = territory;
  const { x, y } = shape.label;
  return (
    <text
      x={x}
      y={y}
      data-small={shape.touchRadius ? "" : undefined}
      data-near={
        progress.owned > 0 &&
        !progress.isComplete &&
        missingCount(progress) <= NEAR_END
          ? ""
          : undefined
      }
      className={styles.label}
    >
      {progress.isComplete ? (
        <tspan x={x} y={y - STAR_OFFSET}>
          ★
        </tspan>
      ) : null}
      <tspan x={x} y={y}>
        {`${progress.owned}/${progress.total}`}
      </tspan>
    </text>
  );
}
