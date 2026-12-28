import { createSeededRng } from "@/lib/rng";
import { makeClub } from "@/test/fixtures";
import {
  chiSquare,
  chiSquareCritical,
  degreesOfFreedom,
  tally,
  uniform,
} from "@/test/statistics";
import { BOOSTER_SIZE, RARITY_ODDS } from "./booster";
import { clubRegion } from "./club";
import {
  buyLocalBooster,
  LOCAL_BOOSTER_PRICES,
  localAreaSchema,
  localChoices,
  LocalAreaUnavailableError,
} from "./local-booster";
import { InsufficientIngotsError } from "./wallet";

// 6 clubs en Haute-Garonne et 1 dans le Gers (Occitanie), 2 en Gironde
// (Nouvelle-Aquitaine).
const clubs = [
  ...Array.from({ length: 6 }, (_, index) =>
    makeClub({ id: `hg-${index}`, department: "31" }),
  ),
  makeClub({ id: "gers-0", department: "32" }),
  makeClub({ id: "naq-0", department: "33" }),
  makeClub({ id: "naq-1", department: "33" }),
];

describe("booster local", () => {
  it("ne propose que les régions qui ont assez de clubs", () => {
    expect(localChoices(clubs, "region")).toEqual([
      { area: { kind: "region", id: "occ" }, name: "Occitanie", clubs: 7 },
    ]);
  });

  it("ne propose que les départements qui ont assez de clubs", () => {
    expect(localChoices(clubs, "department")).toEqual([
      {
        area: { kind: "department", id: "31" },
        name: "Haute-Garonne",
        clubs: 6,
      },
    ]);
  });

  it("coûte plus cher pour un département, plus ciblé, que pour une région", () => {
    expect(LOCAL_BOOSTER_PRICES).toEqual({ region: 150, department: 200 });
  });

  it("tire des clubs différents de la région, au prix régional", () => {
    const { wallet, cards } = buyLocalBooster(
      { ingots: 200, bonusBoosters: 1 },
      clubs,
      { kind: "region", id: "occ" },
      createSeededRng(3),
    );
    expect(wallet).toEqual({ ingots: 50, bonusBoosters: 1 });
    expect(cards).toHaveLength(BOOSTER_SIZE);
    expect(new Set(cards.map(({ clubId }) => clubId)).size).toBe(BOOSTER_SIZE);
    for (const card of cards) {
      const club = clubs.find(({ id }) => id === card.clubId)!;
      expect(clubRegion(club)).toBe("occ");
    }
  });

  it("tire des clubs du département, au prix départemental", () => {
    const { wallet, cards } = buyLocalBooster(
      { ingots: 250, bonusBoosters: 0 },
      clubs,
      { kind: "department", id: "31" },
      createSeededRng(5),
    );
    expect(wallet.ingots).toBe(50);
    for (const card of cards) expect(card.clubId).toMatch(/^hg-/);
  });

  it("refuse sans assez de lingots ou de clubs", () => {
    expect(() =>
      buyLocalBooster(
        { ingots: 199, bonusBoosters: 0 },
        clubs,
        { kind: "department", id: "31" },
        Math.random,
      ),
    ).toThrow(InsufficientIngotsError);
    expect(() =>
      buyLocalBooster(
        { ingots: 500, bonusBoosters: 0 },
        clubs,
        { kind: "region", id: "naq" },
        Math.random,
      ),
    ).toThrow(LocalAreaUnavailableError);
    expect(() =>
      buyLocalBooster(
        { ingots: 500, bonusBoosters: 0 },
        clubs,
        { kind: "department", id: "32" },
        Math.random,
      ),
    ).toThrow(LocalAreaUnavailableError);
  });

  it("valide un territoire venu du navigateur", () => {
    expect(
      localAreaSchema.safeParse({ kind: "department", id: "31" }).success,
    ).toBe(true);
    expect(
      localAreaSchema.safeParse({ kind: "department", id: "occ" }).success,
    ).toBe(false);
    expect(
      localAreaSchema.safeParse({ kind: "commune", id: "31" }).success,
    ).toBe(false);
  });
});

/**
 * Fréquences observées, graine fixe : un booster local suit les probabilités
 * de rareté d'un booster normal (publiées sur `/probabilites`) et tire au
 * hasard parmi les clubs du territoire, et eux seuls. Seuils au risque de
 * 0,1 % (voir `src/test/statistics.ts`).
 */
describe("fréquences observées d'un booster local", () => {
  const BOOSTERS = 20_000;
  // Occitanie : 12 clubs en Haute-Garonne, 9 dans le Tarn ; autour, 10 clubs
  // en Gironde (Nouvelle-Aquitaine) qui ne doivent jamais sortir.
  const territory = [
    ...Array.from({ length: 12 }, (_, index) =>
      makeClub({ id: `hg-${index}`, department: "31" }),
    ),
    ...Array.from({ length: 9 }, (_, index) =>
      makeClub({ id: `tarn-${index}`, department: "81" }),
    ),
    ...Array.from({ length: 10 }, (_, index) =>
      makeClub({ id: `gironde-${index}`, department: "33" }),
    ),
  ];

  it.each([
    [{ kind: "region", id: "occ" }, 21, 2026],
    [{ kind: "department", id: "31" }, 12, 3131],
  ] as const)(
    "%o : raretés publiées, clubs du territoire à chances égales",
    (area, size, seed) => {
      const rng = createSeededRng(seed);
      const price = LOCAL_BOOSTER_PRICES[area.kind];
      const cards = Array.from(
        { length: BOOSTERS },
        () =>
          buyLocalBooster(
            { ingots: price, bonusBoosters: 0 },
            territory,
            area,
            rng,
          ).cards,
      ).flat();

      const inArea = territory.filter((club) =>
        area.kind === "region"
          ? clubRegion(club) === area.id
          : club.department === area.id,
      );
      expect(inArea).toHaveLength(size);
      const expectedClubs = uniform(inArea.map((club) => club.id));
      // Un club hors du territoire a une probabilité nulle : l'écart serait infini.
      expect(
        chiSquare(tally(cards.map(({ clubId }) => clubId)), expectedClubs),
      ).toBeLessThan(chiSquareCritical(degreesOfFreedom(expectedClubs)));

      expect(
        chiSquare(tally(cards.map(({ rarity }) => rarity)), RARITY_ODDS),
      ).toBeLessThan(chiSquareCritical(degreesOfFreedom(RARITY_ODDS)));
    },
  );
});
