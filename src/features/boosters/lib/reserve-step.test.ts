import { reserveStep } from "./reserve-step";

describe("reserveStep", () => {
  it("ouvre tant qu'il reste un booster, même avec des récompenses à prendre", () => {
    expect(reserveStep({ boosters: 1, rewards: 3, ingots: 500 })).toBe("open");
  });

  it("propose d'abord ce qui est gratuit, avant de dépenser des lingots", () => {
    expect(reserveStep({ boosters: 0, rewards: 1, ingots: 500 })).toBe(
      "rewards",
    );
  });

  it("propose l'échange de lingots quand il n'y a plus rien à prendre", () => {
    expect(reserveStep({ boosters: 0, rewards: 0, ingots: 100 })).toBe(
      "exchange",
    );
  });

  it("mène aux missions quand les lingots manquent, jamais à un achat", () => {
    expect(reserveStep({ boosters: 0, rewards: 0, ingots: 99 })).toBe(
      "missions",
    );
  });
});
