import { parseSimulationCookie, simulationCookie } from "./cookie";

describe("cookie du joueur simulé", () => {
  it("désigne un joueur et ses scénarios, dans l'ordre", () => {
    const player = { playerId: "abc-12", scenarios: ["vip", "riche"] as const };
    expect(simulationCookie(player)).toBe("abc-12.vip.riche");
    expect(parseSimulationCookie("abc-12.vip.riche")).toEqual(player);
    expect(parseSimulationCookie("abc-12")).toEqual({
      playerId: "abc-12",
      scenarios: [],
    });
  });

  it.each([
    undefined,
    "",
    "ABC.vip",
    "a b.vip",
    "joueur.inconnu",
    `${"a".repeat(41)}.vip`,
  ])("refuse %o", (value) => {
    expect(parseSimulationCookie(value)).toBeNull();
  });
});
