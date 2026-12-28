import { duplicateCount, type Collection, type OwnedCard } from "./collection";
import type { Rarity } from "./card";
import { NotEnoughDuplicatesError, recycleDuplicates } from "./recycling";
import type { Wallet } from "./wallet";

const WALLET: Wallet = { ingots: 40, bonusBoosters: 2 };

const owned = (clubId: string, rarity: Rarity, count: number): OwnedCard => ({
  clubId,
  rarity,
  count,
  firstObtainedAt: "2026-10-13T10:00:00.000Z",
});

/** Exemplaires restants par carte, pour lire le résultat d'un coup d'œil. */
const counts = (collection: Collection) =>
  Object.fromEntries(
    collection.map(({ clubId, rarity, count }) => [
      `${clubId} ${rarity}`,
      count,
    ]),
  );

describe("recyclage des doublons", () => {
  it("échange 20 doublons contre 1 booster bonus, sans toucher aux lingots", () => {
    const { collection, wallet } = recycleDuplicates(
      [owned("albi", "common", 26)],
      WALLET,
    );
    expect(counts(collection)).toEqual({ "albi common": 6 });
    expect(wallet).toEqual({ ingots: 40, bonusBoosters: 3 });
  });

  it("prend les plus communs d'abord, quel que soit l'ordre de la collection", () => {
    const { collection } = recycleDuplicates(
      [
        owned("albi", "legendary", 4),
        owned("albi", "epic", 6),
        owned("albi", "rare", 9),
        owned("albi", "common", 8),
      ],
      WALLET,
    );
    // 7 communes, 8 rares, puis 5 épiques : la légendaire est épargnée.
    expect(counts(collection)).toEqual({
      "albi legendary": 4,
      "albi epic": 1,
      "albi rare": 1,
      "albi common": 1,
    });
  });

  it("à rareté égale, suit l'ordre des clubs et non celui de la collection", () => {
    const cards = [
      owned("castres", "common", 16),
      owned("albi", "common", 11),
      owned("brive", "common", 1),
    ];
    const expected = {
      "albi common": 1,
      "brive common": 1,
      "castres common": 6,
    };
    expect(counts(recycleDuplicates(cards, WALLET).collection)).toEqual(
      expected,
    );
    expect(
      counts(recycleDuplicates(cards.toReversed(), WALLET).collection),
    ).toEqual(expected);
  });

  it("garde un exemplaire de chaque carte quand tous les doublons partent", () => {
    const cards = [
      owned("albi", "common", 11),
      owned("albi", "legendary", 11),
      owned("brive", "rare", 1),
    ];
    const { collection } = recycleDuplicates(cards, WALLET);
    expect(collection).toEqual(cards.map((card) => ({ ...card, count: 1 })));
    expect(duplicateCount(collection)).toBe(0);
  });

  it("refuse à 19 doublons, même avec plus de 20 cartes", () => {
    expect(() =>
      recycleDuplicates(
        [owned("albi", "common", 20), owned("brive", "common", 1)],
        WALLET,
      ),
    ).toThrow(NotEnoughDuplicatesError);
  });
});
