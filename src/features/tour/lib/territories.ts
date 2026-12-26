import {
  albumProgress,
  BOOSTER_SIZE,
  regionOfDepartment,
  type Album,
  type AlbumProgress,
  type Club,
  type DepartmentCode,
  type RegionId,
} from "@/domain";

/** Un territoire de la carte, avec l'album qui le suit dans le classeur. */
interface Territory {
  readonly albumId: string;
  readonly name: string;
  readonly progress: AlbumProgress;
}

interface DepartmentTerritory extends Territory {
  readonly code: DepartmentCode;
}

export interface RegionTerritory extends Territory {
  readonly id: RegionId;
  /** Départements qui ont au moins un club, des plus fournis aux moins fournis. */
  readonly departments: readonly DepartmentTerritory[];
}

/** Avancement de chaque région du jeu et de ses départements. */
export function regionTerritories(
  albums: readonly Album[],
  clubs: readonly Club[],
  owned: ReadonlySet<string>,
): RegionTerritory[] {
  const territory = (album: Album): Territory => ({
    albumId: album.id,
    name: album.title,
    progress: albumProgress(album, clubs, owned),
  });
  const departments = albums.flatMap((album): DepartmentTerritory[] =>
    album.rule.type === "department"
      ? [{ ...territory(album), code: album.rule.department }]
      : [],
  );
  return albums.flatMap((album): RegionTerritory[] => {
    if (album.rule.type !== "region") return [];
    const { region } = album.rule;
    return [
      {
        ...territory(album),
        id: region,
        departments: departments
          .filter(({ code }) => regionOfDepartment(code) === region)
          .sort((a, b) => b.progress.total - a.progress.total),
      },
    ];
  });
}

export const missingCount = ({ owned, total }: AlbumProgress): number =>
  total - owned;

/** Un objectif doit valoir le voyage : de quoi remplir un booster de clubs du coin. */
const OBJECTIVE_MIN_CLUBS = BOOSTER_SIZE;

/** La région incomplète la plus proche de la fin ; `null` s'il n'en reste pas. */
export function nextObjective(
  regions: readonly RegionTerritory[],
): RegionTerritory | null {
  const [closest] = regions
    .filter(
      ({ progress }) =>
        progress.total >= OBJECTIVE_MIN_CLUBS && !progress.isComplete,
    )
    .sort(
      (a, b) =>
        missingCount(a.progress) - missingCount(b.progress) ||
        b.progress.ratio - a.progress.ratio,
    );
  return closest ?? null;
}

/** Éclairage d'un territoire : `empty` n'a pas de club, `complete` est en or. */
export type FieldShade =
  "empty" | "dark" | "dim" | "lit" | "bright" | "blazing" | "complete";

/** Du plus éclairé au moins éclairé : part des clubs possédés à atteindre. */
const SHADE_STEPS = [
  { from: 2 / 3, shade: "blazing" },
  { from: 4 / 9, shade: "bright" },
  { from: 2 / 9, shade: "lit" },
] as const;

export function fieldShade(progress: AlbumProgress): FieldShade {
  if (progress.total === 0) return "empty";
  if (progress.isComplete) return "complete";
  if (progress.owned === 0) return "dark";
  return SHADE_STEPS.find(({ from }) => progress.ratio >= from)?.shade ?? "dim";
}
