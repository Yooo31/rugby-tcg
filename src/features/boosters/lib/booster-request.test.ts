import { LOCAL_BOOSTER_PRICES, type LocalArea } from "@/domain";
import type { ReadyGame } from "@/features/game";
import {
  boostersLeft,
  canOpen,
  drawRequest,
  requestVariant,
  type BoosterRequest,
} from "./booster-request";

const REGION: LocalArea = { kind: "region", id: "occ" };
const DEPARTMENT: LocalArea = { kind: "department", id: "31" };

type OpeningState = Pick<ReadyGame, "boosters" | "vip" | "ingots">;

function state({
  free = 0,
  bonus = 0,
  vip = "locked",
  ingots = 0,
}: {
  free?: number;
  bonus?: number;
  vip?: "locked" | "ready" | "waiting";
  ingots?: number;
}): OpeningState {
  return {
    boosters: { free, bonus },
    vip: { booster: { status: vip } },
    ingots,
  } as unknown as OpeningState;
}

describe("demande d'ouverture", () => {
  it("compte les boosters gratuits et bonus de la réserve", () => {
    expect(boostersLeft(state({ free: 2, bonus: 3 }))).toBe(5);
  });

  it("n'ouvre un booster normal qu'avec un booster en réserve, gratuit ou bonus", () => {
    const general: BoosterRequest = { kind: "general" };
    expect(canOpen(state({}), general)).toBe(false);
    expect(canOpen(state({ bonus: 1 }), general)).toBe(true);
    expect(canOpen(state({ free: 1 }), general)).toBe(true);
  });

  it("n'ouvre le booster VIP que quand il est prêt", () => {
    const vip: BoosterRequest = { kind: "vip" };
    expect(canOpen(state({ vip: "locked", free: 3 }), vip)).toBe(false);
    expect(canOpen(state({ vip: "waiting" }), vip)).toBe(false);
    expect(canOpen(state({ vip: "ready" }), vip)).toBe(true);
  });

  it.each([REGION, DEPARTMENT])(
    "n'ouvre un booster local ($kind) qu'avec de quoi le payer",
    (area) => {
      const local: BoosterRequest = { kind: "local", area };
      const price = LOCAL_BOOSTER_PRICES[area.kind];
      expect(canOpen(state({ ingots: price - 1, free: 3 }), local)).toBe(false);
      expect(canOpen(state({ ingots: price }), local)).toBe(true);
    },
  );

  it("montre le sachet régional pour un booster régional ou départemental", () => {
    expect(requestVariant({ kind: "general" })).toBe("general");
    expect(requestVariant({ kind: "vip" })).toBe("vip");
    expect(requestVariant({ kind: "local", area: DEPARTMENT })).toBe(
      "regional",
    );
  });

  it("demande au serveur le tirage du booster choisi", async () => {
    const opened = { cards: [], special: null };
    const game = {
      openBooster: vi.fn(async () => opened),
      openVipBooster: vi.fn(async () => opened),
      openLocalBooster: vi.fn(async () => opened),
    } as unknown as ReadyGame;

    await drawRequest(game, { kind: "general" });
    expect(game.openBooster).toHaveBeenCalledOnce();
    await drawRequest(game, { kind: "vip" });
    expect(game.openVipBooster).toHaveBeenCalledOnce();
    expect(await drawRequest(game, { kind: "local", area: DEPARTMENT })).toBe(
      opened,
    );
    expect(game.openLocalBooster).toHaveBeenCalledWith(DEPARTMENT);
  });
});
