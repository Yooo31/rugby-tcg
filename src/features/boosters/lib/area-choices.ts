import {
  clubMatchesRule,
  localChoices,
  type AlbumRule,
  type Club,
  type LocalArea,
  type LocalAreaKind,
} from "@/domain";

interface AreaChoice {
  readonly area: LocalArea;
  readonly name: string;
  /** Clubs du territoire déjà dans la collection, sur le total. */
  readonly owned: number;
  readonly total: number;
}

function areaRule(area: LocalArea): AlbumRule {
  return area.kind === "region"
    ? { type: "region", region: area.id }
    : { type: "department", department: area.id };
}

/** Territoires d'un booster local, avec l'avancement du joueur dans chacun. */
export function areaChoices(
  clubs: readonly Club[],
  kind: LocalAreaKind,
  ownedClubs: ReadonlySet<string>,
): AreaChoice[] {
  return localChoices(clubs, kind).map(({ area, name, clubs: total }) => {
    const rule = areaRule(area);
    const owned = clubs.filter(
      (club) => ownedClubs.has(club.id) && clubMatchesRule(club, rule),
    ).length;
    return { area, name, owned, total };
  });
}
