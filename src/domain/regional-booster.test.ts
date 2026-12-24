import { createSeededRng } from "@/lib/rng";
import { makeClub } from "@/test/fixtures";
import { BOOSTER_SIZE } from "./booster";
import { clubRegion } from "./club";
import {
  buyRegionalBooster,
  REGIONAL_BOOSTER_PRICE,
  regionalChoices,
  RegionUnavailableError,
} from "./regional-booster";
import { InsufficientIngotsError } from "./wallet";

// 6 clubs en Haute-Garonne (Occitanie), 2 en Gironde (Nouvelle-Aquitaine).
const clubs = [
  ...Array.from({ length: 6 }, (_, index) =>
    makeClub({ id: `occ-${index}`, department: "31" }),
  ),
  makeClub({ id: "naq-0", department: "33" }),
  makeClub({ id: "naq-1", department: "33" }),
];

describe("booster régional", () => {
  it("ne propose que les régions qui ont assez de clubs", () => {
    expect(regionalChoices(clubs)).toEqual([
      { id: "occ", name: "Occitanie", clubs: 6 },
    ]);
  });

  it("tire 5 clubs différents de la région et coûte 150 lingots", () => {
    const { wallet, cards } = buyRegionalBooster(
      { ingots: 200, bonusBoosters: 1 },
      clubs,
      "occ",
      createSeededRng(3),
    );
    expect(wallet).toEqual({
      ingots: 200 - REGIONAL_BOOSTER_PRICE,
      bonusBoosters: 1,
    });
    expect(cards).toHaveLength(BOOSTER_SIZE);
    expect(new Set(cards.map(({ clubId }) => clubId)).size).toBe(BOOSTER_SIZE);
    for (const card of cards) {
      const club = clubs.find(({ id }) => id === card.clubId)!;
      expect(clubRegion(club)).toBe("occ");
    }
  });

  it("refuse sans assez de lingots ou de clubs", () => {
    expect(() =>
      buyRegionalBooster(
        { ingots: 149, bonusBoosters: 0 },
        clubs,
        "occ",
        Math.random,
      ),
    ).toThrow(InsufficientIngotsError);
    expect(() =>
      buyRegionalBooster(
        { ingots: 500, bonusBoosters: 0 },
        clubs,
        "naq",
        Math.random,
      ),
    ).toThrow(RegionUnavailableError);
  });
});
