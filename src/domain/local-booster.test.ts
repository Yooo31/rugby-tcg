import { createSeededRng } from "@/lib/rng";
import { makeClub } from "@/test/fixtures";
import { BOOSTER_SIZE } from "./booster";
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
