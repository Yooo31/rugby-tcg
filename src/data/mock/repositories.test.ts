import { z } from "zod";
import {
  BOOSTER_SIZE,
  BoosterQuotaExceededError,
  DAILY_MISSION_COUNT,
  VIP_MAX_FREE_BOOSTERS,
  VIP_MISSION_COUNT,
  clubRegion,
  clubSchema,
  collectionSchema,
  CosmeticUnavailableError,
  DEFAULT_COSMETICS,
  DEFAULT_EQUIPPED,
  duplicateCount,
  NotEnoughDuplicatesError,
  ownedClubIds,
  PLAYABLE_DIVISIONS,
  MAX_FREE_BOOSTERS,
  InsufficientIngotsError,
  isPlayableDivision,
  RewardNotClaimableError,
  FIRST_BOOSTER_REWARD,
  INSTALL_REWARD,
  NOTIFICATIONS_REWARD,
} from "@/domain";
import { createSeededRng } from "@/lib/rng";
import { makeClubs } from "@/test/fixtures";
import { CLUB_CATALOG, FULL_CLUB_CATALOG } from "../catalog";
import { createMockRepositories } from "./repositories";
import { createMemoryStore, readJson } from "./storage";

function setup(
  options: Partial<Parameters<typeof createMockRepositories>[0]> = {},
) {
  const store = createMemoryStore();
  let current = new Date("2026-10-13T09:00:00");
  const { player, clubs, albums } = createMockRepositories({
    store,
    rng: createSeededRng(1),
    now: () => current,
    ...options,
  });
  return {
    store,
    player,
    clubs,
    albums,
    setNow: (value: string) => {
      current = new Date(value);
    },
  };
}

describe("catalogue des clubs", () => {
  it("contient des clubs valides aux identifiants uniques", () => {
    expect(CLUB_CATALOG.length).toBeGreaterThan(100);
    expect(new Set(CLUB_CATALOG.map((club) => club.id)).size).toBe(
      CLUB_CATALOG.length,
    );
    for (const club of CLUB_CATALOG)
      expect(clubSchema.safeParse(club).success).toBe(true);
  });

  it("couvre toutes les divisions jouables", () => {
    expect(new Set(CLUB_CATALOG.map((club) => club.division)).size).toBe(
      PLAYABLE_DIVISIONS.length,
    );
  });
});

describe("catalogue", () => {
  it("expose les clubs et les albums", async () => {
    const { clubs, albums } = setup();
    expect(await clubs.list()).toHaveLength(CLUB_CATALOG.length);
    expect((await albums.list()).map((album) => album.id)).toContain(
      "departement-31",
    );
  });
});

describe("boosters", () => {
  it("donne à un nouveau joueur une réserve pleine, aucune carte et aucun lingot", async () => {
    const { player } = setup();
    expect(await player.get()).toMatchObject({
      collection: [],
      ingots: 0,
      boosters: { free: MAX_FREE_BOOSTERS, bonus: 0, nextFreeAt: null },
      claimedAlbumIds: [],
    });
  });

  it("ouvre un booster, range les cartes et décompte le quota", async () => {
    const { player } = setup();
    const opening = await player.openBooster();

    expect(opening.cards).toHaveLength(BOOSTER_SIZE);
    expect(opening.player.boosters).toMatchObject({
      free: MAX_FREE_BOOSTERS - 1,
      bonus: 0,
    });
    expect(await player.get()).toEqual(opening.player);
  });

  it("bloque quand la réserve est vide, puis rend un booster 4 heures plus tard", async () => {
    const { player, setNow } = setup();
    for (let opening = 0; opening < MAX_FREE_BOOSTERS; opening += 1)
      await player.openBooster();

    await expect(player.openBooster()).rejects.toBeInstanceOf(
      BoosterQuotaExceededError,
    );
    const { collection, boosters } = await player.get();
    expect(boosters.nextFreeAt).toBe(new Date("2026-10-13T13:00:00").getTime());

    setNow("2026-10-13T12:59:59");
    expect((await player.get()).boosters.free).toBe(0);

    setNow("2026-10-13T13:00:00");
    const later = await player.get();
    expect(later.boosters.free).toBe(1);
    expect(later.collection).toEqual(collection);
  });

  it("repart d'un état vierge si le stockage est corrompu", async () => {
    const { player, store } = setup();
    store.setItem("rugby-tcg:collection", "{pas du json");
    store.setItem("rugby-tcg:wallet", JSON.stringify({ ingots: -5 }));
    expect(await player.get()).toMatchObject({ collection: [], ingots: 0 });
  });
});

describe("missions de bienvenue", () => {
  const statuses = (snapshot: {
    welcomeMissions: readonly { mission: { id: string }; status: string }[];
  }) =>
    snapshot.welcomeMissions.map(({ mission, status }) => [mission.id, status]);

  it("récompense le premier booster, puis les notifications une fois activées", async () => {
    const { player } = setup({
      welcomeMissions: { notifications: "completed" },
    });
    expect(statuses(await player.get())).toEqual([
      ["first-booster", "locked"],
      ["notifications", "locked"],
    ]);
    await expect(
      player.claimWelcomeMission("notifications"),
    ).rejects.toBeInstanceOf(RewardNotClaimableError);

    const opened = await player.openBooster();
    expect(statuses(opened.player)[0]).toEqual(["first-booster", "claimable"]);
    const first = await player.claimWelcomeMission("first-booster");
    expect(first.boosters.bonus).toBe(FIRST_BOOSTER_REWARD.boosters);

    const second = await player.claimWelcomeMission("notifications");
    expect(second.ingots).toBe(first.ingots + NOTIFICATIONS_REWARD.ingots);
    expect(second.boosters.bonus).toBe(
      FIRST_BOOSTER_REWARD.boosters + NOTIFICATIONS_REWARD.boosters,
    );
    expect(statuses(second)).toEqual([
      ["first-booster", "claimed"],
      ["notifications", "claimed"],
    ]);
    await expect(
      player.claimWelcomeMission("notifications"),
    ).rejects.toBeInstanceOf(RewardNotClaimableError);
  });

  it("ne propose aux joueurs déjà inscrits que les notifications", async () => {
    const { player } = setup({
      welcomeMissions: { "first-booster": "waived" },
    });
    await player.openBooster();
    expect(statuses(await player.get())).toEqual([["notifications", "locked"]]);
    await expect(
      player.claimWelcomeMission("first-booster"),
    ).rejects.toBeInstanceOf(RewardNotClaimableError);
  });
});

describe("missions proposées sur téléphone", () => {
  it("prennent la place d'une mission du jour, qui n'avance plus, puis la rendent", async () => {
    const { player } = setup();
    await player.openBooster();
    const before = (await player.get()).missions;

    const proposed = await player.proposeWelcomeMission("install");
    expect(proposed.missions).toHaveLength(before.length - 1);
    const replaced = before.find(
      ({ mission }) =>
        !proposed.missions.some((entry) => entry.mission.id === mission.id),
    )!;
    await player.openBooster();

    const installed = await player.completeInstallMission();
    expect(installed.missions).toHaveLength(before.length);
    expect(
      installed.missions.find(
        ({ mission }) => mission.id === replaced.mission.id,
      )?.progress,
    ).toBe(replaced.progress);

    const claimed = await player.claimWelcomeMission("install");
    expect(claimed.ingots).toBe(installed.ingots + INSTALL_REWARD.ingots);
  });
});

describe("missions", () => {
  it("avance à chaque ouverture, se récupère une seule fois et crédite les lingots", async () => {
    const { player } = setup();
    for (let opening = 0; opening < MAX_FREE_BOOSTERS; opening += 1)
      await player.openBooster();

    const { missions } = await player.get();
    const done = missions.find((entry) => entry.status === "claimable");
    if (!done)
      throw new Error(
        "Aucune mission terminée après 3 boosters : revoir le vivier.",
      );

    const after = await player.claimMission(done.mission.id);
    expect(after.ingots).toBe(done.mission.reward.ingots);
    expect(
      after.missions.find((entry) => entry.mission.id === done.mission.id)
        ?.status,
    ).toBe("claimed");

    await expect(player.claimMission(done.mission.id)).rejects.toBeInstanceOf(
      RewardNotClaimableError,
    );
    expect((await player.get()).ingots).toBe(done.mission.reward.ingots);
  });

  it("refuse une mission qui n'est pas terminée", async () => {
    const { player } = setup();
    const [{ mission }] = (await player.get()).missions;
    await expect(player.claimMission(mission.id)).rejects.toBeInstanceOf(
      RewardNotClaimableError,
    );
  });

  it("repart de zéro le lendemain", async () => {
    const { player, setNow } = setup();
    await player.openBooster();
    setNow("2026-10-14T08:00:00");
    const { missions } = await player.get();
    expect(
      missions.every(
        (entry) => entry.progress === 0 && entry.status === "locked",
      ),
    ).toBe(true);
  });
});

describe("récompenses d'album", () => {
  // 5 clubs, tous du même département : un seul booster termine tous les albums.
  const tinyLeague = { clubs: makeClubs(5) };

  it("récompense un album terminé, une seule fois", async () => {
    const { player } = setup(tinyLeague);
    await player.openBooster();

    const after = await player.claimAlbumReward("france");
    expect(after.claimedAlbumIds).toEqual(["france"]);
    expect(after.ingots).toBe(25);

    await expect(player.claimAlbumReward("france")).rejects.toBeInstanceOf(
      RewardNotClaimableError,
    );
  });

  it("refuse un album incomplet ou inconnu", async () => {
    const { player } = setup();
    await player.openBooster();
    await expect(player.claimAlbumReward("france")).rejects.toBeInstanceOf(
      RewardNotClaimableError,
    );
    await expect(player.claimAlbumReward("inconnu")).rejects.toBeInstanceOf(
      RewardNotClaimableError,
    );
  });
});

describe("boutique", () => {
  const withIngots = (
    store: ReturnType<typeof setup>["store"],
    ingots: number,
  ) =>
    store.setItem(
      "rugby-tcg:wallet",
      JSON.stringify({ ingots, bonusBoosters: 0 }),
    );

  it("refuse un achat sans lingots", async () => {
    const { player } = setup();
    await expect(player.buyBoosters("single")).rejects.toBeInstanceOf(
      InsufficientIngotsError,
    );
  });

  it("vend le lot de 10 boosters pour 900 lingots", async () => {
    const { player, store } = setup();
    withIngots(store, 1000);
    expect(await player.buyBoosters("pack")).toMatchObject({
      ingots: 100,
      boosters: { free: MAX_FREE_BOOSTERS, bonus: 10 },
    });
  });

  it("vend un booster bonus, utilisable une fois la réserve vide", async () => {
    const { player, store } = setup();
    withIngots(store, 100);
    expect(await player.buyBoosters("single")).toMatchObject({
      ingots: 0,
      boosters: { bonus: 1 },
    });

    for (let opening = 0; opening < MAX_FREE_BOOSTERS; opening += 1)
      await player.openBooster();
    const { player: afterBonus } = await player.openBooster();
    expect(afterBonus.boosters).toMatchObject({ free: 0, bonus: 0 });
    await expect(player.openBooster()).rejects.toBeInstanceOf(
      BoosterQuotaExceededError,
    );
  });
});

describe("recyclage des doublons", () => {
  const REGIONAL_CLUB = FULL_CLUB_CATALOG.find(
    ({ division }) => !isPlayableDivision(division),
  )!;
  const [FIRST_CLUB, SECOND_CLUB] = CLUB_CATALOG;

  const owned = (clubId: string, count: number) => ({
    clubId,
    rarity: "common",
    count,
    firstObtainedAt: "2026-10-01T10:00:00.000Z",
  });
  const withCards = (
    store: ReturnType<typeof setup>["store"],
    ...cards: ReturnType<typeof owned>[]
  ) => store.setItem("rugby-tcg:collection", JSON.stringify(cards));

  it("échange 20 doublons contre un booster bonus et garde chaque carte", async () => {
    const { player, store } = setup();
    withCards(store, owned(FIRST_CLUB.id, 15), owned(SECOND_CLUB.id, 10));

    const after = await player.recycleDuplicates();
    expect(duplicateCount(after.collection)).toBe(3);
    expect(ownedClubIds(after.collection)).toEqual(
      new Set([FIRST_CLUB.id, SECOND_CLUB.id]),
    );
    expect(after).toMatchObject({
      ingots: 0,
      boosters: { free: MAX_FREE_BOOSTERS, bonus: 1 },
    });
    expect(await player.get()).toEqual(after);
  });

  it("refuse un second échange faute de doublons, sans rien changer", async () => {
    const { player, store } = setup();
    withCards(store, owned(FIRST_CLUB.id, 25));
    const after = await player.recycleDuplicates();
    await expect(player.recycleDuplicates()).rejects.toBeInstanceOf(
      NotEnoughDuplicatesError,
    );
    expect(await player.get()).toEqual(after);
  });

  it("ne compte ni ne prend les cartes d'une division masquée", async () => {
    const { player, store } = setup();
    withCards(store, owned(REGIONAL_CLUB.id, 30), owned(FIRST_CLUB.id, 20));
    // 19 doublons affichés : ceux de la division masquée ne complètent pas.
    expect(duplicateCount((await player.get()).collection)).toBe(19);
    await expect(player.recycleDuplicates()).rejects.toBeInstanceOf(
      NotEnoughDuplicatesError,
    );

    withCards(store, owned(REGIONAL_CLUB.id, 30), owned(FIRST_CLUB.id, 21));
    const after = await player.recycleDuplicates();
    expect(duplicateCount(after.collection)).toBe(0);
    expect(
      readJson(store, "rugby-tcg:collection", collectionSchema, []),
    ).toContainEqual(owned(REGIONAL_CLUB.id, 30));
  });
});

describe("readJson", () => {
  it("renvoie la valeur de repli quand la clé est absente", () => {
    expect(readJson(createMemoryStore(), "absente", z.number(), 7)).toBe(7);
  });
});

describe("série de connexion", () => {
  it("se récupère une fois par jour et continue le lendemain", async () => {
    const { player, setNow } = setup();
    const first = await player.claimStreak();
    expect(first.ingots).toBe(10);
    expect(first.streak).toMatchObject({ day: 1, status: "claimed" });
    await expect(player.claimStreak()).rejects.toBeInstanceOf(
      RewardNotClaimableError,
    );

    setNow("2026-10-14T09:00:00");
    expect((await player.claimStreak()).ingots).toBe(30);
  });
});

describe("cosmétiques", () => {
  const withWallet = (store: ReturnType<typeof setup>["store"]) =>
    store.setItem(
      "rugby-tcg:wallet",
      JSON.stringify({ ingots: 300, bonusBoosters: 0 }),
    );

  it("équipe d'abord ceux de départ, toujours possédés", async () => {
    const { player } = setup();
    const { cosmetics } = await player.get();
    expect(cosmetics.equipped).toEqual(DEFAULT_EQUIPPED);
    expect(cosmetics.owned).toEqual(Object.values(DEFAULT_COSMETICS));
  });

  it("achète un dos en lingots, l'équipe et le garde", async () => {
    const { player, store } = setup();
    withWallet(store);
    await expect(player.equipCosmetic("back-night")).rejects.toBeInstanceOf(
      CosmeticUnavailableError,
    );
    const bought = await player.buyCosmetic("back-night");
    expect(bought.ingots).toBe(150);
    expect(bought.cosmetics.owned).toContain("back-night");
    await expect(player.buyCosmetic("back-night")).rejects.toBeInstanceOf(
      CosmeticUnavailableError,
    );
    await expect(player.buyCosmetic("back-leather")).rejects.toBeInstanceOf(
      InsufficientIngotsError,
    );

    const equipped = await player.equipCosmetic("back-night");
    expect(equipped.cosmetics.equipped["card-back"]).toBe("back-night");
    expect((await player.get()).cosmetics.equipped["card-back"]).toBe(
      "back-night",
    );
  });

  it("offre le dos « Tableau noir » au 30e jour de série, pour de bon", async () => {
    const { player, store, setNow } = setup();
    store.setItem(
      "rugby-tcg:streak",
      JSON.stringify({ count: 29, lastDay: "2026-10-12" }),
    );
    expect((await player.get()).cosmetics.owned).not.toContain("back-chalk");
    const claimed = await player.claimStreak();
    expect(claimed.cosmetics.owned).toContain("back-chalk");

    // La série retombe : le dos reste acquis, et s'équipe.
    setNow("2026-10-20T09:00:00");
    await player.claimStreak();
    const equipped = await player.equipCosmetic("back-chalk");
    expect(equipped.cosmetics.equipped["card-back"]).toBe("back-chalk");
  });

  it("enregistre aussi un cosmétique gagné à l'ouverture d'un booster", async () => {
    // Série atteinte avant l'arrivée des cosmétiques : rien n'est encore stocké.
    const { player, store } = setup();
    store.setItem(
      "rugby-tcg:streak",
      JSON.stringify({ count: 30, lastDay: "2026-10-13" }),
    );
    await player.openBooster();
    expect(
      readJson(store, "rugby-tcg:owned-cosmetics", z.array(z.string()), []),
    ).toContain("back-chalk");
  });
});

describe("divisions masquées", () => {
  it("garde une carte régionale possédée mais ne la montre plus", async () => {
    const regional = makeClubs(1, "regionale3")[0];
    const store = createMemoryStore();
    store.setItem(
      "rugby-tcg:collection",
      JSON.stringify([
        {
          clubId: regional.id,
          rarity: "common",
          count: 1,
          firstObtainedAt: "2026-10-01",
        },
      ]),
    );
    const { player } = createMockRepositories({ store });
    expect((await player.get()).collection).toEqual([]);

    await player.openBooster();
    const stored = JSON.parse(
      store.getItem("rugby-tcg:collection") ?? "[]",
    ) as { clubId: string }[];
    expect(stored.some((card) => card.clubId === regional.id)).toBe(true);
  });
});

describe("passe de saison (mock)", () => {
  const start = new Date("2026-10-13T09:00:00").getTime();
  const season = {
    id: "s1",
    title: "Saison test",
    startsAt: start - 1000,
    endsAt: start + 30 * 24 * 60 * 60 * 1000,
  };

  it("gagne des points en ouvrant un booster, refuse un palier non atteint", async () => {
    const repositories = createMockRepositories({
      store: createMemoryStore(),
      now: () => new Date(start),
      season,
    });
    const opening = await repositories.player.openBooster();
    expect(opening.player.season).toMatchObject({ xp: 10, tier: 0 });
    await expect(
      repositories.player.claimSeasonTier(1, "free"),
    ).rejects.toBeInstanceOf(RewardNotClaimableError);
  });

  it("ne compte rien hors saison", async () => {
    const repositories = createMockRepositories({
      store: createMemoryStore(),
      now: () => new Date(start),
    });
    expect((await repositories.player.openBooster()).player.season).toBeNull();
  });
});

describe("pass VIP (mock)", () => {
  const start = new Date("2026-10-13T09:00:00").getTime();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const vipMemberships = [
    { startsAt: start - DAY_MS, endsAt: start + 29 * DAY_MS },
  ];

  it("porte la réserve à 5 et ajoute deux missions VIP", async () => {
    const { player } = setup({ vipMemberships });
    const snapshot = await player.get();
    expect(snapshot.boosters.free).toBe(VIP_MAX_FREE_BOOSTERS);
    expect(snapshot.missions).toHaveLength(
      DAILY_MISSION_COUNT + VIP_MISSION_COUNT,
    );
    expect(snapshot.missions.filter(({ isVip }) => isVip)).toHaveLength(
      VIP_MISSION_COUNT,
    );
    expect(snapshot.vip).toMatchObject({
      isActive: true,
      booster: { status: "ready" },
    });
  });

  it("ouvre un booster VIP sans commune, puis attend 48 heures", async () => {
    const { player, setNow } = setup({ vipMemberships });
    const opening = await player.openVipBooster();
    expect(opening.cards).toHaveLength(BOOSTER_SIZE);
    expect(opening.cards.some(({ rarity }) => rarity === "common")).toBe(false);
    // Les boosters gratuits ne sont pas touchés.
    expect(opening.player.boosters.free).toBe(VIP_MAX_FREE_BOOSTERS);
    expect(opening.player.vip.booster.status).toBe("waiting");
    await expect(player.openVipBooster()).rejects.toBeInstanceOf(
      BoosterQuotaExceededError,
    );
    setNow("2026-10-15T09:00:00");
    expect((await player.get()).vip.booster.status).toBe("ready");
  });

  it("revient à la réserve de 3 et refuse le booster VIP à la fin", async () => {
    const { player, setNow } = setup({ vipMemberships });
    setNow("2026-11-12T10:00:00");
    const snapshot = await player.get();
    expect(snapshot.vip.isActive).toBe(false);
    expect(snapshot.boosters.free).toBe(MAX_FREE_BOOSTERS);
    expect(snapshot.missions).toHaveLength(DAILY_MISSION_COUNT);
    await expect(player.openVipBooster()).rejects.toBeInstanceOf(
      BoosterQuotaExceededError,
    );
  });
});

describe("booster régional (mock)", () => {
  it("prend 150 lingots et ne tire que des clubs de la région", async () => {
    const { player, store, clubs } = setup();
    store.setItem(
      "rugby-tcg:wallet",
      JSON.stringify({ ingots: 200, bonusBoosters: 0 }),
    );
    const allClubs = await clubs.list();
    const opening = await player.openLocalBooster({
      kind: "region",
      id: "occ",
    });
    expect(opening.player.ingots).toBe(50);
    for (const card of opening.cards) {
      const club = allClubs.find(({ id }) => id === card.clubId)!;
      expect(clubRegion(club)).toBe("occ");
    }
    await expect(
      player.openLocalBooster({ kind: "region", id: "occ" }),
    ).rejects.toBeInstanceOf(InsufficientIngotsError);
  });
});
