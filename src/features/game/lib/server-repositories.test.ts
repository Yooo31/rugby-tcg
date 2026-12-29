import {
  BoosterQuotaExceededError,
  type Leaderboard,
  type PlayerSnapshot,
} from "@/domain";
import * as actions from "../server/actions";
import { RateLimitedError } from "./action-result";
import { createServerRepositories } from "./server-repositories";

// Les actions sont remplacées par des doublures dans src/test/setup.ts.
const mocked = vi.mocked(actions);

describe("dépôts branchés sur les actions serveur", () => {
  it("transmet les paramètres et renvoie l'état du serveur", async () => {
    // Seule l'identité de l'objet compte ici : il doit revenir tel quel.
    const snapshot = { ingots: 7 } as unknown as PlayerSnapshot;
    mocked.playerCommand.mockResolvedValueOnce({ ok: true, value: snapshot });
    const { player } = createServerRepositories();
    await expect(player.claimSeasonTier(3, "free")).resolves.toBe(snapshot);
    expect(mocked.playerCommand).toHaveBeenCalledWith("claimSeasonTier", [
      3,
      "free",
    ]);
  });

  it("redonne au navigateur l'erreur du domaine d'un refus", async () => {
    mocked.playerCommand.mockResolvedValueOnce({
      ok: false,
      error: "booster-quota",
    });
    await expect(
      createServerRepositories().player.openBooster(),
    ).rejects.toBeInstanceOf(BoosterQuotaExceededError);
  });

  it("demande le classement au serveur, et redonne l'erreur d'un refus", async () => {
    const leaderboard = { entries: [] } as unknown as Leaderboard;
    mocked.getLeaderboard.mockResolvedValueOnce({
      ok: true,
      value: leaderboard,
    });
    const repositories = createServerRepositories();
    await expect(repositories.leaderboard.get("occ")).resolves.toBe(
      leaderboard,
    );
    expect(mocked.getLeaderboard).toHaveBeenCalledWith("occ");

    mocked.getLeaderboard.mockResolvedValueOnce({
      ok: false,
      error: "rate-limited",
    });
    await expect(repositories.leaderboard.get(null)).rejects.toBeInstanceOf(
      RateLimitedError,
    );
  });

  it("recharge une page trop ancienne, sans annoncer d'échec", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    window.sessionStorage.clear();
    mocked.playerCommand.mockRejectedValueOnce(
      Object.assign(new Error("inconnue"), { name: "UnrecognizedActionError" }),
    );
    const settled = vi.fn();
    createServerRepositories().player.openBooster().then(settled, settled);
    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
    expect(settled).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("sert le catalogue sans passer par le serveur", async () => {
    const { clubs, albums } = createServerRepositories();
    expect((await clubs.list()).length).toBeGreaterThan(100);
    expect((await albums.list()).length).toBeGreaterThan(10);
  });
});
