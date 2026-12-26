import { RewardNotClaimableError, type PendingReward } from "@/domain";
import { claimAll } from "./claim-all";

const reward = (id: string, ingots: number, boosters = 0): PendingReward => ({
  key: id,
  title: id,
  reward: { ingots, boosters },
  source: { type: "mission", missionId: id },
});

/** Serveur de poche : une récompense prise quitte la liste. */
function server(
  initial: readonly PendingReward[],
  refusals: Readonly<Record<string, Error>> = {},
) {
  let waiting = [...initial];
  const taken: string[] = [];
  const claim = async ({ key }: PendingReward) => {
    const refusal = refusals[key];
    if (refusal) throw refusal;
    taken.push(key);
    waiting = waiting.filter((entry) => entry.key !== key);
    return waiting;
  };
  return { claim, taken, add: (entry: PendingReward) => waiting.push(entry) };
}

describe("claimAll", () => {
  it("prend chaque récompense, une à la fois, et fait le total", async () => {
    const rewards = [reward("a", 10), reward("b", 40, 1), reward("c", 0, 1)];
    const { claim, taken } = server(rewards);
    expect(await claimAll(rewards, claim)).toEqual({
      total: { ingots: 50, boosters: 2 },
      claimed: 3,
      refusal: null,
    });
    expect(taken).toEqual(["a", "b", "c"]);
  });

  it("prend aussi ce qui se débloque en route (un palier, grâce à une mission)", async () => {
    const rewards = [reward("mission", 30)];
    const { claim, taken, add } = server(rewards);
    const result = await claimAll(rewards, async (entry) => {
      if (entry.key === "mission") add(reward("palier", 25));
      return claim(entry);
    });
    expect(taken).toEqual(["mission", "palier"]);
    expect(result.total).toEqual({ ingots: 55, boosters: 0 });
  });

  it("passe une récompense devenue indisponible sans perdre les suivantes", async () => {
    const refusal = new RewardNotClaimableError();
    const rewards = [reward("a", 10), reward("b", 40), reward("c", 5)];
    const { claim, taken } = server(rewards, { b: refusal });
    expect(await claimAll(rewards, claim)).toEqual({
      total: { ingots: 15, boosters: 0 },
      claimed: 2,
      refusal,
    });
    expect(taken).toEqual(["a", "c"]);
  });

  it("s'arrête quand le serveur ne suit plus, et garde ce qui est pris", async () => {
    const failure = new Error("serveur injoignable");
    const rewards = [reward("a", 10), reward("b", 40), reward("c", 5)];
    const { claim, taken } = server(rewards, { b: failure });
    expect(await claimAll(rewards, claim)).toEqual({
      total: { ingots: 10, boosters: 0 },
      claimed: 1,
      refusal: failure,
    });
    expect(taken).toEqual(["a"]);
  });
});
