import { createSeededRng, type Rng } from "@/lib/rng";
import { makeClubs, sequenceRng } from "@/test/fixtures";
import {
  chiSquare,
  chiSquareCritical,
  degreesOfFreedom,
  proportionZ,
  tally,
  uniform,
  Z_TWO_SIDED_999,
} from "@/test/statistics";
import {
  BOOSTER_REFILL_MS,
  BOOSTER_SIZE,
  BoosterQuotaExceededError,
  drawBooster,
  freeBoosters,
  MAX_FREE_BOOSTERS,
  PREMIUM_MAX_FREE_BOOSTERS,
  nextFreeBoosterAt,
  atLeastOnePerBooster,
  drawVipBooster,
  VIP_GUARANTEED_ODDS,
  VIP_SLOT_ODDS,
  RARITY_ODDS,
  rollRarity,
  takeFreeBooster,
} from "./booster";
import { RARITIES, type Card } from "./card";

describe("rollRarity", () => {
  it.each([
    [0, "common"],
    [0.69, "common"],
    [0.7, "rare"],
    [0.91, "rare"],
    [0.92, "epic"],
    [0.985, "epic"],
    [0.99, "legendary"],
    [0.999, "legendary"],
  ] as const)("renvoie pour un tirage de %f la rareté %s", (roll, expected) => {
    expect(rollRarity(() => roll)).toBe(expected);
  });

  it("a des probabilités dont la somme vaut 1", () => {
    const total = Object.values(RARITY_ODDS).reduce(
      (sum, odds) => sum + odds,
      0,
    );
    expect(total).toBeCloseTo(1);
  });

  it("respecte la distribution sur un grand nombre de tirages", () => {
    const rng = createSeededRng(42);
    const draws = 20_000;
    let legendary = 0;
    let common = 0;
    for (let index = 0; index < draws; index += 1) {
      const rarity = rollRarity(rng);
      if (rarity === "legendary") legendary += 1;
      if (rarity === "common") common += 1;
    }
    expect(common / draws).toBeCloseTo(RARITY_ODDS.common, 1);
    expect(legendary / draws).toBeCloseTo(RARITY_ODDS.legendary, 2);
  });
});

describe("drawBooster", () => {
  it("tire 5 clubs tous différents", () => {
    const cards = drawBooster(makeClubs(8), createSeededRng(7));
    expect(cards).toHaveLength(BOOSTER_SIZE);
    expect(new Set(cards.map((card) => card.clubId)).size).toBe(BOOSTER_SIZE);
  });

  it("est déterministe pour une graine donnée", () => {
    const clubs = makeClubs(20);
    expect(drawBooster(clubs, createSeededRng(3))).toEqual(
      drawBooster(clubs, createSeededRng(3)),
    );
  });

  it("tire la rareté indépendamment de la division du club", () => {
    // Deux valeurs par carte : choix du club (0 → le premier), puis rareté (0.995 → légendaire).
    const cards = drawBooster(
      makeClubs(5, "regionale3"),
      sequenceRng([0, 0.995]),
    );
    expect(cards.every((card) => card.rarity === "legendary")).toBe(true);
  });

  it("refuse un jeu de clubs trop petit", () => {
    expect(() => drawBooster(makeClubs(4), Math.random)).toThrow(
      /au moins 5 clubs/,
    );
  });
});

describe("réserve de boosters gratuits", () => {
  const start = Date.UTC(2026, 9, 13, 9, 0, 0);
  const afterRefills = (count: number) => start + count * BOOSTER_REFILL_MS;

  it("est pleine pour un nouveau joueur, sans compte à rebours", () => {
    expect(freeBoosters(null, start)).toBe(MAX_FREE_BOOSTERS);
    expect(nextFreeBoosterAt(null, start)).toBeNull();
  });

  it("se vide à chaque ouverture puis bloque", () => {
    let reserve = takeFreeBooster(null, start);
    while (reserve.count > 0) reserve = takeFreeBooster(reserve, start);
    expect(freeBoosters(reserve, start)).toBe(0);
    expect(() => takeFreeBooster(reserve, start)).toThrow(
      BoosterQuotaExceededError,
    );
  });

  it("rend un booster toutes les 4 heures, à partir de la première ouverture", () => {
    const reserve = { count: 0, since: start };
    expect(nextFreeBoosterAt(reserve, start)).toBe(afterRefills(1));
    expect(freeBoosters(reserve, afterRefills(1) - 1)).toBe(0);
    expect(freeBoosters(reserve, afterRefills(1))).toBe(1);
    expect(nextFreeBoosterAt(reserve, afterRefills(1))).toBe(afterRefills(2));
    expect(freeBoosters(reserve, afterRefills(2))).toBe(2);
  });

  it("ne dépasse jamais le plafond, même après une longue absence", () => {
    const reserve = { count: 1, since: start };
    expect(freeBoosters(reserve, afterRefills(50))).toBe(MAX_FREE_BOOSTERS);
    expect(nextFreeBoosterAt(reserve, afterRefills(50))).toBeNull();
  });

  it("lance le compte à rebours à la première ouverture d'une réserve pleine", () => {
    const later = afterRefills(50);
    expect(
      takeFreeBooster({ count: MAX_FREE_BOOSTERS, since: start }, later),
    ).toEqual({
      count: MAX_FREE_BOOSTERS - 1,
      since: later,
    });
  });

  it("conserve le temps déjà attendu quand on ouvre en cours de recharge", () => {
    // Vide à `start` ; une heure après le premier retour, on ouvre ce booster.
    const oneHourIntoSecondRefill = afterRefills(1) + 60 * 60 * 1000;
    const reserve = takeFreeBooster(
      { count: 0, since: start },
      oneHourIntoSecondRefill,
    );
    expect(reserve).toEqual({ count: 0, since: afterRefills(1) });
    expect(nextFreeBoosterAt(reserve, oneHourIntoSecondRefill)).toBe(
      afterRefills(2),
    );
  });

  it("garde 3 boosters en réserve et en rend un toutes les 4 heures", () => {
    const fourHours = 4 * 60 * 60 * 1000;
    expect(MAX_FREE_BOOSTERS).toBe(3);
    // Réserve vidée, puis un booster ouvert dès qu'il revient : 6 en 24 heures.
    let reserve = { count: 0, since: start };
    for (let refill = 1; refill <= 6; refill += 1) {
      const at = start + refill * fourHours;
      expect(freeBoosters(reserve, at - 1)).toBe(0);
      expect(freeBoosters(reserve, at)).toBe(1);
      reserve = takeFreeBooster(reserve, at);
    }
  });

  it("accepte une réserve plus grande pour le premium", () => {
    const reserve = { count: 0, since: start };
    expect(freeBoosters(null, start, PREMIUM_MAX_FREE_BOOSTERS)).toBe(5);
    expect(
      freeBoosters(reserve, afterRefills(50), PREMIUM_MAX_FREE_BOOSTERS),
    ).toBe(5);
    expect(
      nextFreeBoosterAt(reserve, afterRefills(4), PREMIUM_MAX_FREE_BOOSTERS),
    ).toBe(afterRefills(5));
    expect(
      takeFreeBooster(
        { count: 5, since: start },
        start,
        PREMIUM_MAX_FREE_BOOSTERS,
      ),
    ).toEqual({ count: 4, since: start });
  });

  it("ignore une horloge qui recule", () => {
    expect(freeBoosters({ count: 1, since: start }, start - 10_000)).toBe(1);
  });
});

describe("atLeastOnePerBooster", () => {
  it("cumule la chance sur les cartes du booster", () => {
    expect(atLeastOnePerBooster(0)).toBe(0);
    expect(atLeastOnePerBooster(1)).toBe(1);
    expect(atLeastOnePerBooster(RARITY_ODDS.legendary)).toBeCloseTo(0.049, 3);
  });
});

describe("booster VIP", () => {
  it("n'a aucune commune et toujours une épique ou mieux en premier", () => {
    const clubs = makeClubs(20);
    const rng = createSeededRng(7);
    const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
    for (let index = 0; index < 2_000; index += 1) {
      const cards = drawVipBooster(clubs, rng);
      expect(new Set(cards.map(({ clubId }) => clubId)).size).toBe(
        BOOSTER_SIZE,
      );
      expect(["epic", "legendary"]).toContain(cards[0]!.rarity);
      for (const card of cards) counts[card.rarity] += 1;
    }
    expect(counts.common).toBe(0);
    // 4 cartes sur 5 à 75 % de rares : environ 60 % du total.
    expect(counts.rare / 10_000).toBeGreaterThan(0.55);
    expect(counts.rare / 10_000).toBeLessThan(0.65);
  });

  it("publie des probabilités de somme 1", () => {
    const sum = (odds: Record<string, number | undefined>) =>
      Object.values(odds).reduce<number>(
        (total, part) => total + (part ?? 0),
        0,
      );
    expect(sum(VIP_GUARANTEED_ODDS)).toBeCloseTo(1);
    expect(sum(VIP_SLOT_ODDS)).toBeCloseTo(1);
    expect(rollRarity(() => 0.999_999_9, { rare: 0.5, epic: 0.4 })).toBe(
      "rare",
    );
  });
});

/**
 * Fréquences observées sur un grand nombre de boosters, graine fixe : elles
 * doivent coller aux probabilités publiées sur `/probabilites`. Seuils au
 * risque de 0,1 % (voir `src/test/statistics.ts`).
 */
describe("fréquences observées des tirages", () => {
  const BOOSTERS = 40_000;
  const clubs = makeClubs(60);

  function draw(drawOne: (rng: Rng) => Card[], seed: number): Card[][] {
    const rng = createSeededRng(seed);
    return Array.from({ length: BOOSTERS }, () => drawOne(rng));
  }

  const normal = draw((rng) => drawBooster(clubs, rng), 2026);
  const rarities = (boosters: Card[][], slots?: (slot: number) => boolean) =>
    tally(
      boosters.flatMap((cards) =>
        cards
          .filter((_, slot) => slots?.(slot) ?? true)
          .map((card) => card.rarity),
      ),
    );

  it("raretés d'un booster normal : celles publiées, à chaque place", () => {
    const critical = chiSquareCritical(degreesOfFreedom(RARITY_ODDS));
    expect(chiSquare(rarities(normal), RARITY_ODDS)).toBeLessThan(critical);
    for (let slot = 0; slot < BOOSTER_SIZE; slot += 1)
      expect(
        chiSquare(
          rarities(normal, (index) => index === slot),
          RARITY_ODDS,
        ),
        `place ${slot + 1}`,
      ).toBeLessThan(critical);
  });

  it("chance d'au moins une carte de chaque rareté par booster : celle publiée", () => {
    for (const { id } of RARITIES) {
      const hits = normal.filter((cards) =>
        cards.some((card) => card.rarity === id),
      ).length;
      const published = atLeastOnePerBooster(RARITY_ODDS[id]);
      expect(Math.abs(proportionZ(hits, BOOSTERS, published)), id).toBeLessThan(
        Z_TWO_SIDED_999,
      );
    }
  });

  it("chaque club a la même chance d'être tiré", () => {
    const observed = tally(normal.flat().map((card) => card.clubId));
    const expected = uniform(clubs.map((club) => club.id));
    expect(chiSquare(observed, expected)).toBeLessThan(
      chiSquareCritical(degreesOfFreedom(expected)),
    );
  });

  it("détecterait une probabilité décalée d'un seul point", () => {
    // Garde-fou du test lui-même : assez de tirages pour voir une légendaire
    // à 2 % au lieu de 1 %, ce que les tests ci-dessus doivent refuser.
    const shifted = { ...RARITY_ODDS, common: 0.69, legendary: 0.02 };
    expect(chiSquare(rarities(normal), shifted)).toBeGreaterThan(
      10 * chiSquareCritical(degreesOfFreedom(shifted)),
    );
  });

  describe("booster VIP", () => {
    const vip = draw((rng) => drawVipBooster(clubs, rng), 4848);

    it("première carte : épique ou légendaire, aux probabilités publiées", () => {
      const first = rarities(vip, (slot) => slot === 0);
      expect(chiSquare(first, VIP_GUARANTEED_ODDS)).toBeLessThan(
        chiSquareCritical(degreesOfFreedom(VIP_GUARANTEED_ODDS)),
      );
    });

    it("quatre autres cartes : rares, épiques ou légendaires, aux probabilités publiées", () => {
      const others = rarities(vip, (slot) => slot > 0);
      expect(others.has("common")).toBe(false);
      expect(chiSquare(others, VIP_SLOT_ODDS)).toBeLessThan(
        chiSquareCritical(degreesOfFreedom(VIP_SLOT_ODDS)),
      );
    });

    it("clubs tous différents et tirés au hasard, comme un booster normal", () => {
      expect(
        vip.every(
          (cards) =>
            new Set(cards.map(({ clubId }) => clubId)).size === BOOSTER_SIZE,
        ),
      ).toBe(true);
      const expected = uniform(clubs.map((club) => club.id));
      expect(
        chiSquare(tally(vip.flat().map(({ clubId }) => clubId)), expected),
      ).toBeLessThan(chiSquareCritical(degreesOfFreedom(expected)));
    });
  });
});
