import type { BoosterOpening, PlayerRepository } from "@/data";
import type { PlayerSnapshot } from "@/domain";
import { InvalidGameRequestError } from "./action-result";
import { executePlayerCommand, PLAYER_METHODS } from "./player-command";

// Seule l'identité des objets compte ici : ils doivent revenir tels quels.
const SNAPSHOT = { ingots: 7 } as unknown as PlayerSnapshot;
const OPENING = {
  cards: [],
  special: null,
  player: SNAPSHOT,
} as unknown as BoosterOpening;

function fakePlayer(): PlayerRepository {
  const opening = vi.fn(async () => OPENING);
  const snapshot = vi.fn(async () => SNAPSHOT);
  return {
    get: snapshot,
    openBooster: opening,
    buyBoosters: snapshot,
    recycleDuplicates: snapshot,
    claimMission: snapshot,
    claimWelcomeMission: snapshot,
    proposeWelcomeMission: snapshot,
    completeInstallMission: snapshot,
    claimAlbumReward: snapshot,
    claimSeasonTier: snapshot,
    claimGiveaway: snapshot,
    claimStreak: snapshot,
    openVipBooster: opening,
    openLocalBooster: opening,
    buyCosmetic: snapshot,
    equipCosmetic: snapshot,
    setUsername: snapshot,
  };
}

describe("commande du joueur", () => {
  it("appelle la méthode du dépôt avec ses paramètres validés", async () => {
    const player = fakePlayer();
    const afterOpening = vi.fn(async () => undefined);
    await expect(
      executePlayerCommand(player, "claimSeasonTier", [3, "free"], {
        afterOpening,
      }),
    ).resolves.toBe(SNAPSHOT);
    expect(player.claimSeasonTier).toHaveBeenCalledWith(3, "free");
  });

  it.each([
    ["méthode inconnue", "deleteEverything", []],
    ["paramètre en trop", "openBooster", ["x"]],
    ["paramètre invalide", "claimMission", ["../../etc"]],
    ["palier hors limites", "claimSeasonTier", [999, "free"]],
    ["mission jamais proposée", "proposeWelcomeMission", ["first-booster"]],
    ["mission de bienvenue inconnue", "claimWelcomeMission", ["parrainage"]],
    [
      "région inconnue",
      "openLocalBooster",
      [{ kind: "region", id: "atlantide" }],
    ],
    [
      "département donné pour une région",
      "openLocalBooster",
      [{ kind: "region", id: "31" }],
    ],
    ["paramètres absents", "setUsername", undefined],
  ])("refuse une %s sans toucher au dépôt", async (_, method, args) => {
    const player = fakePlayer();
    await expect(
      executePlayerCommand(player, method, args, {
        afterOpening: async () => undefined,
      }),
    ).rejects.toBeInstanceOf(InvalidGameRequestError);
    for (const fn of Object.values(player)) expect(fn).not.toHaveBeenCalled();
  });

  it.each([
    ["openBooster", []],
    ["openVipBooster", []],
    ["openLocalBooster", [{ kind: "department", id: "31" }]],
  ])("règle le parrainage après %s", async (method, args) => {
    const afterOpening = vi.fn(async () => undefined);
    await executePlayerCommand(fakePlayer(), method, args, { afterOpening });
    expect(afterOpening).toHaveBeenCalledOnce();
  });

  it("ne règle rien après une action qui n'ouvre pas de booster", async () => {
    const afterOpening = vi.fn(async () => undefined);
    await executePlayerCommand(fakePlayer(), "claimStreak", [], {
      afterOpening,
    });
    expect(afterOpening).not.toHaveBeenCalled();
  });

  it("ne fait jamais échouer une ouverture pour le parrainage", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      executePlayerCommand(fakePlayer(), "openVipBooster", [], {
        afterOpening: async () => {
          throw new Error("parrain verrouillé");
        },
      }),
    ).resolves.toBe(OPENING);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("connaît chaque méthode du dépôt du joueur", () => {
    expect([...PLAYER_METHODS].sort()).toEqual(
      Object.keys(fakePlayer()).sort(),
    );
  });
});
