import { buildPermanentAlbums, type Club } from "@/domain";
import { makeClub } from "@/test/fixtures";
import {
  fieldShade,
  nextObjective,
  regionTerritories,
  type RegionTerritory,
} from "./territories";

function clubsIn(department: Club["department"], count: number): Club[] {
  return Array.from({ length: count }, (_, index) =>
    makeClub({ id: `${department}-${index}`, department }),
  );
}

function territoriesOf(clubs: readonly Club[], owned: readonly string[] = []) {
  return regionTerritories(buildPermanentAlbums(clubs), clubs, new Set(owned));
}

const find = (regions: readonly RegionTerritory[], id: string) =>
  regions.find((region) => region.id === id);

describe("regionTerritories", () => {
  it("compte les clubs possédés de la région et de chaque département", () => {
    const clubs = [...clubsIn("29", 3), ...clubsIn("35", 4)];
    const bretagne = find(territoriesOf(clubs, ["29-0", "35-1"]), "bre");

    expect(bretagne).toMatchObject({
      name: "Bretagne",
      albumId: "region-bre",
      progress: { owned: 2, total: 7 },
    });
    // Les départements les plus fournis d'abord ; sans club, pas d'entrée.
    expect(
      bretagne?.departments.map(({ code, name, albumId, progress }) => [
        code,
        name,
        albumId,
        progress.owned,
        progress.total,
      ]),
    ).toEqual([
      ["35", "Ille-et-Vilaine", "departement-35", 1, 4],
      ["29", "Finistère", "departement-29", 1, 3],
    ]);
  });

  it("rattache les deux départements corses malgré leur lettre", () => {
    const clubs = [...clubsIn("2A", 1), ...clubsIn("2B", 1)];
    expect(
      find(territoriesOf(clubs), "cor")?.departments.map(({ code }) => code),
    ).toEqual(["2A", "2B"]);
  });
});

describe("nextObjective", () => {
  it("vise la région incomplète à laquelle il manque le moins de clubs", () => {
    const clubs = [
      ...clubsIn("29", 9),
      ...clubsIn("31", 20),
      ...clubsIn("59", 6),
    ];
    const owned = ["29-0", "29-1", "29-2", "29-3", "29-4", "29-5", "29-6"];
    expect(nextObjective(territoriesOf(clubs, owned))?.id).toBe("bre");
  });

  it("à égalité, préfère la région la plus avancée", () => {
    const clubs = [...clubsIn("29", 5), ...clubsIn("31", 8)];
    const owned = ["31-0", "31-1", "31-2"];
    expect(nextObjective(territoriesOf(clubs, owned))?.id).toBe("occ");
  });

  it("écarte les régions de moins de 5 clubs et les régions au complet", () => {
    const clubs = [
      ...clubsIn("2A", 4),
      ...clubsIn("29", 5),
      ...clubsIn("31", 30),
    ];
    const bretagne = clubsIn("29", 5).map(({ id }) => id);
    expect(nextObjective(territoriesOf(clubs, bretagne))?.id).toBe("occ");
    expect(
      nextObjective(territoriesOf(clubs.slice(0, 9), bretagne)),
    ).toBeNull();
  });
});

describe("fieldShade", () => {
  const progress = (owned: number, total: number) => ({
    owned,
    total,
    ratio: total === 0 ? 0 : owned / total,
    isComplete: total > 0 && owned === total,
  });

  it("éclaire la pelouse avec l'avancement, et garde l'or pour le complet", () => {
    expect(fieldShade(progress(0, 0))).toBe("empty");
    expect(fieldShade(progress(0, 90))).toBe("dark");
    expect(fieldShade(progress(1, 90))).toBe("dim");
    expect(fieldShade(progress(30, 90))).toBe("lit");
    expect(fieldShade(progress(50, 90))).toBe("bright");
    expect(fieldShade(progress(89, 90))).toBe("blazing");
    expect(fieldShade(progress(90, 90))).toBe("complete");
  });
});
