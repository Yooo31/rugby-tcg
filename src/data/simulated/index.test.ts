import { CATALOG_ALBUMS, CLUB_CATALOG } from "../catalog";
import {
  albumProgress,
  BOOSTER_SIZE,
  ownedClubIds,
  MAX_FREE_BOOSTERS,
  RewardNotClaimableError,
  VIP_MAX_FREE_BOOSTERS,
} from "@/domain";
import { simulatedRepositories } from "./index";
import { PREPARED_ALBUM_ID, SIMULATED_USERNAME } from "./scenarios";

vi.mock("server-only", () => ({}));

let next = 0;
/** Un joueur simulé neuf à chaque appel. */
const player = (...scenarios: string[]) =>
  simulatedRepositories([`test-${(next += 1)}`, ...scenarios].join(".")).player;

describe("serveur simulé", () => {
  it("garde l'état d'un joueur d'une requête à l'autre", async () => {
    const cookie = "garde.riche";
    await simulatedRepositories(cookie).player.openBooster();
    const again = simulatedRepositories(cookie);
    expect(again.playerId).toBe("garde");
    expect((await again.player.get()).collection).toHaveLength(BOOSTER_SIZE);
    // Un autre état de départ fait un autre joueur.
    expect(
      (await simulatedRepositories("garde").player.get()).collection,
    ).toHaveLength(0);
  });

  it("sans cookie valide, sert le joueur par défaut", async () => {
    const anonymous = simulatedRepositories(undefined);
    expect(anonymous.playerId).toBe("joueur");
    expect(simulatedRepositories("pas valide !")).toBe(anonymous);
  });

  it("joueur neuf : pseudo choisi, réserve pleine, aucun lingot", async () => {
    const snapshot = await player().get();
    expect(snapshot.username).toBe(SIMULATED_USERNAME);
    expect(snapshot.boosters.free).toBe(MAX_FREE_BOOSTERS);
    expect(snapshot.ingots).toBe(0);
    expect(snapshot.collection).toHaveLength(0);
  });

  it("VIP : pass en cours, réserve agrandie", async () => {
    const snapshot = await player("vip").get();
    expect(snapshot.vip.isActive).toBe(true);
    expect(snapshot.boosters.free).toBe(VIP_MAX_FREE_BOOSTERS);
  });

  it("sans booster : réserve vide, série prise, aucun lingot", async () => {
    const repository = player("sans-booster");
    const snapshot = await repository.get();
    expect(snapshot.boosters.free).toBe(0);
    expect(snapshot.ingots).toBe(0);
    expect(snapshot.streak.status).toBe("claimed");
    await expect(repository.openBooster()).rejects.toThrow();
  });

  it("missions terminées : toutes à récupérer, VIP comprises", async () => {
    const statuses = async (...scenarios: string[]) =>
      (await player("missions-terminees", ...scenarios).get()).missions.map(
        ({ status }) => status,
      );
    expect(await statuses()).toEqual(["claimable", "claimable"]);
    expect(await statuses("vip")).toHaveLength(4);
    expect(new Set(await statuses("vip"))).toEqual(new Set(["claimable"]));
  });

  it("albums : presque fini, puis complet à récupérer une fois", async () => {
    const album = CATALOG_ALBUMS.find(({ id }) => id === PREPARED_ALBUM_ID)!;
    const progress = async (repository: ReturnType<typeof player>) =>
      albumProgress(
        album,
        CLUB_CATALOG,
        ownedClubIds((await repository.get()).collection),
      );
    const almost = await progress(player("album-presque-fini"));
    expect(almost.owned).toBe(almost.total - 1);

    const complete = player("album-complet");
    expect((await progress(complete)).isComplete).toBe(true);
    await complete.claimAlbumReward(PREPARED_ALBUM_ID);
    await expect(complete.claimAlbumReward(PREPARED_ALBUM_ID)).rejects.toThrow(
      RewardNotClaimableError,
    );
  });

  it("doublons : de quoi recycler, et pas plus d'une fois", async () => {
    const repository = player("doublons");
    const before = await repository.get();
    await repository.recycleDuplicates();
    const after = await repository.get();
    expect(after.boosters.bonus).toBe(before.boosters.bonus + 1);
    await expect(repository.recycleDuplicates()).rejects.toThrow();
  });

  it("riche : de quoi acheter", async () => {
    const repository = player("riche");
    const { ingots } = await repository.buyBoosters("single");
    expect(ingots).toBeGreaterThan(0);
  });
});
