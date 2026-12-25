import { RARITIES, type Rarity } from "@/domain";
import { bestPull, bestPullLabel, PULL_EFFECTS } from "./best-pull";

const pull = (...rarities: Rarity[]) =>
  rarities.map((rarity, index) => ({
    clubId: `club-${index}`,
    rarity,
    isNewClub: true,
    isNewCard: true,
  }));

describe("bestPull", () => {
  it("retient la rareté la plus haute, quel que soit l'ordre", () => {
    expect(bestPull({ cards: pull("common", "epic", "rare") })).toBe("epic");
    expect(bestPull({ cards: pull("common", "common") })).toBe("common");
  });

  it("place la carte spéciale au-dessus de tout", () => {
    expect(
      bestPull({
        cards: pull("legendary"),
        special: { id: "equipe-de-france", isNew: true },
      }),
    ).toBe("special");
  });
});

describe("bestPullLabel", () => {
  it("annonce la meilleure carte", () => {
    expect(bestPullLabel("legendary")).toBe("Meilleure carte : légendaire");
    expect(bestPullLabel("special")).toBe("Carte spéciale");
  });
});

describe("PULL_EFFECTS", () => {
  it("fait durer le suspense avec la rareté", () => {
    const waits = RARITIES.map(({ id }) => PULL_EFFECTS[id].suspense);
    expect([...waits].sort((a, b) => a - b)).toEqual(waits);
  });
});
