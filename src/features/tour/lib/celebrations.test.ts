import {
  buildPermanentAlbums,
  type Album,
  type Club,
  type PulledCard,
} from "@/domain";
import { makeClub } from "@/test/fixtures";
import { finishedAlbums, isClaimable } from "./celebrations";

/** Deux clubs en Bretagne, deux en Normandie, sur deux divisions. */
const CLUBS = [
  makeClub({ id: "brest", department: "29", division: "federale3" }),
  makeClub({ id: "vannes", department: "56", division: "prod2" }),
  makeClub({ id: "caen", department: "14", division: "federale3" }),
  makeClub({ id: "rouen", department: "76", division: "federale3" }),
];

const card = (clubId: string, isNewClub = true): PulledCard => ({
  clubId,
  rarity: "common",
  isNewClub,
  isNewCard: isNewClub,
});

function gameWith(owned: readonly string[], clubs: readonly Club[] = CLUBS) {
  return {
    clubs,
    albums: buildPermanentAlbums(clubs),
    collection: owned.map((clubId) => ({
      clubId,
      rarity: "common" as const,
      count: 1,
      firstObtainedAt: "2026-01-01T00:00:00.000Z",
    })),
    claimedAlbumIds: [] as string[],
  };
}
const ids = (albums: readonly Album[]) => albums.map(({ id }) => id);

describe("finishedAlbums", () => {
  it("fête la région que cette carte vient de terminer, pas son département", () => {
    expect(
      ids(finishedAlbums([card("brest")], gameWith(["brest", "vannes"]))),
    ).toEqual(["region-bre"]);
  });

  it("ignore un album terminé avant cette ouverture", () => {
    // La Bretagne attend sa récompense depuis longtemps ; Caen ne finit rien.
    expect(
      ids(
        finishedAlbums(
          [card("caen"), card("brest", false)],
          gameWith(["brest", "vannes", "caen"]),
        ),
      ),
    ).toEqual([]);
  });

  it("va du plus petit au plus grand : région, division, France", () => {
    expect(
      ids(
        finishedAlbums(
          [card("rouen")],
          gameWith(["brest", "vannes", "caen", "rouen"]),
        ),
      ),
    ).toEqual(["region-nor", "division-federale3", "france"]);
  });
});

describe("isClaimable", () => {
  it("s'éteint une fois la récompense prise", () => {
    const game = gameWith(["brest", "vannes"]);
    const bretagne = game.albums.find(({ id }) => id === "region-bre")!;
    expect(isClaimable(bretagne, game)).toBe(true);
    expect(
      isClaimable(bretagne, { ...game, claimedAlbumIds: ["region-bre"] }),
    ).toBe(false);
  });
});
