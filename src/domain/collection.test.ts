import { makeClub } from "@/test/fixtures";
import type { Rarity } from "./card";
import {
  addCards,
  bestCard,
  duplicateCount,
  holdingsByClub,
  ownedClubIds,
  totalCards,
  type Collection,
  type OwnedCard,
} from "./collection";

const at = "2026-10-13T10:00:00.000Z";

describe("addCards", () => {
  it("crée les cartes et signale les nouveautés", () => {
    const { collection, pulled } = addCards(
      [],
      [{ clubId: "a", rarity: "common" }],
      at,
    );
    expect(collection).toEqual([
      { clubId: "a", rarity: "common", count: 1, firstObtainedAt: at },
    ]);
    expect(pulled).toEqual([
      { clubId: "a", rarity: "common", isNewClub: true, isNewCard: true },
    ]);
  });

  it("empile les doublons sans changer la date de première obtention", () => {
    const initial: Collection = [
      { clubId: "a", rarity: "common", count: 1, firstObtainedAt: at },
    ];
    const { collection, pulled } = addCards(
      initial,
      [{ clubId: "a", rarity: "common" }],
      "plus tard",
    );
    expect(collection).toEqual([
      { clubId: "a", rarity: "common", count: 2, firstObtainedAt: at },
    ]);
    expect(pulled[0]).toMatchObject({ isNewClub: false, isNewCard: false });
  });

  it("distingue une nouvelle rareté d'un club déjà connu", () => {
    const initial: Collection = [
      { clubId: "a", rarity: "common", count: 1, firstObtainedAt: at },
    ];
    const { collection, pulled } = addCards(
      initial,
      [{ clubId: "a", rarity: "epic" }],
      at,
    );
    expect(collection).toHaveLength(2);
    expect(pulled[0]).toMatchObject({ isNewClub: false, isNewCard: true });
  });

  it("ne marque nouveau qu'une fois un club tiré deux fois dans le même lot", () => {
    const { pulled } = addCards(
      [],
      [
        { clubId: "a", rarity: "common" },
        { clubId: "a", rarity: "rare" },
      ],
      at,
    );
    expect(pulled.map((card) => card.isNewClub)).toEqual([true, false]);
  });

  it("ne mute pas la collection d'origine", () => {
    const initial: Collection = Object.freeze([
      Object.freeze({
        clubId: "a",
        rarity: "common" as const,
        count: 1,
        firstObtainedAt: at,
      }),
    ]);
    expect(() =>
      addCards(initial, [{ clubId: "a", rarity: "common" }], at),
    ).not.toThrow();
    expect(initial[0].count).toBe(1);
  });
});

describe("statistiques de collection", () => {
  const collection: Collection = [
    { clubId: "a", rarity: "common", count: 3, firstObtainedAt: at },
    { clubId: "a", rarity: "legendary", count: 1, firstObtainedAt: at },
    { clubId: "b", rarity: "rare", count: 1, firstObtainedAt: at },
  ];

  it("liste les clubs possédés sans doublon", () => {
    expect([...ownedClubIds(collection)]).toEqual(["a", "b"]);
  });

  it("retient la meilleure rareté de chaque club", () => {
    const best = [...holdingsByClub(collection).values()].map(
      ({ clubId, bestRarity }) => [clubId, bestRarity],
    );
    expect(Object.fromEntries(best)).toEqual({ a: "legendary", b: "rare" });
  });

  it("compte les exemplaires et les doublons", () => {
    expect(totalCards(collection)).toBe(5);
    expect(duplicateCount(collection)).toBe(2);
  });
});

describe("holdingsByClub", () => {
  it("regroupe les raretés et exemplaires de chaque club", () => {
    const holdings = holdingsByClub([
      { clubId: "a", rarity: "rare", count: 2, firstObtainedAt: "2026-10-02" },
      {
        clubId: "b",
        rarity: "common",
        count: 1,
        firstObtainedAt: "2026-10-01",
      },
      {
        clubId: "a",
        rarity: "legendary",
        count: 1,
        firstObtainedAt: "2026-10-05",
      },
      {
        clubId: "a",
        rarity: "common",
        count: 3,
        firstObtainedAt: "2026-10-01",
      },
    ]);
    expect([...holdings.keys()]).toEqual(["a", "b"]);
    expect(holdings.get("a")).toEqual({
      clubId: "a",
      copies: { rare: 2, legendary: 1, common: 3 },
      bestRarity: "legendary",
      total: 6,
      lastUnlockedAt: "2026-10-05",
    });
    expect(holdings.get("b")).toEqual({
      clubId: "b",
      copies: { common: 1 },
      bestRarity: "common",
      total: 1,
      lastUnlockedAt: "2026-10-01",
    });
  });

  it("est vide pour une collection vide", () => {
    expect(holdingsByClub([]).size).toBe(0);
  });
});

describe("bestCard", () => {
  const clubs = [
    makeClub({ id: "elite", division: "top14" }),
    makeClub({ id: "village", division: "federale3" }),
  ];
  const clubsById = new Map(clubs.map((club) => [club.id, club]));
  const owned = (clubId: string, rarity: Rarity): OwnedCard => ({
    clubId,
    rarity,
    count: 1,
    firstObtainedAt: "2026-12-26T10:00:00.000Z",
  });

  it("préfère la rareté, puis la puissance du club", () => {
    expect(
      bestCard([owned("elite", "rare"), owned("village", "epic")], clubsById),
    ).toMatchObject({ clubId: "village", rarity: "epic" });
    expect(
      bestCard([owned("village", "rare"), owned("elite", "rare")], clubsById),
    ).toMatchObject({ clubId: "elite" });
  });

  it("ignore un club masqué, et ne montre rien sans carte", () => {
    expect(bestCard([owned("inconnu", "legendary")], clubsById)).toBeNull();
    expect(bestCard([], clubsById)).toBeNull();
  });
});
