import type { OwnedCard } from "@/domain";
import { makeClub } from "@/test/fixtures";
import { featuredCard } from "./featured-card";

const owned = (clubId: string, rarity: OwnedCard["rarity"]): OwnedCard => ({
  clubId,
  rarity,
  count: 1,
  firstObtainedAt: "2026-12-01T10:00:00.000Z",
});
const clubsById = new Map(
  ["pau", "brive"].map((id) => [id, makeClub({ id })] as const),
);
const collection = [owned("pau", "common"), owned("brive", "epic")];

describe("featuredCard", () => {
  it("montre la carte choisie", () => {
    const saved = JSON.stringify({ clubId: "pau", rarity: "common" });
    expect(featuredCard(saved, collection, clubsById)?.clubId).toBe("pau");
  });

  it.each([
    ["rien n'est choisi", null],
    ["le choix est illisible", "{pas du json"],
    ["le choix n'est pas une carte", '{"clubId":3}'],
    ["la carte n'est plus possédée", '{"clubId":"pau","rarity":"legendary"}'],
    ["le club n'existe plus", '{"clubId":"dissous","rarity":"common"}'],
  ])("retombe sur la meilleure carte quand %s", (_title, saved) => {
    const cards = [...collection, owned("dissous", "common")];
    expect(featuredCard(saved, cards, clubsById)?.clubId).toBe("brive");
  });

  it("ne montre rien sans carte", () => {
    expect(featuredCard(null, [], clubsById)).toBeNull();
  });
});
