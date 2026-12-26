import { makeClub } from "@/test/fixtures";
import { areaChoices } from "./area-choices";

const clubs = [
  ...Array.from({ length: 6 }, (_, index) =>
    makeClub({ id: `occ-${index}`, department: "31" }),
  ),
  ...Array.from({ length: 5 }, (_, index) =>
    makeClub({ id: `naq-${index}`, department: "33" }),
  ),
];

describe("areaChoices", () => {
  it("compte les clubs possédés dans chaque territoire", () => {
    const owned = new Set(["occ-0", "occ-1", "naq-0"]);
    expect(areaChoices(clubs, "region", owned)).toMatchObject([
      { area: { kind: "region", id: "occ" }, owned: 2, total: 6 },
      { area: { kind: "region", id: "naq" }, owned: 1, total: 5 },
    ]);
    expect(areaChoices(clubs, "department", owned)).toMatchObject([
      { name: "Haute-Garonne", owned: 2, total: 6 },
      { name: "Gironde", owned: 1, total: 5 },
    ]);
  });
});
