import { makeClub } from "@/test/fixtures";
import { buildPermanentAlbums } from "./album";
import { MISSION_POOL, type MissionProgress } from "./mission";
import { pendingRewards, type RewardState } from "./pending-rewards";
import { seasonProgress } from "./season";
import { welcomeProgress } from "./welcome-mission";

const clubs = [
  makeClub({ id: "a", division: "top14", department: "31" }),
  makeClub({ id: "b", division: "prod2", department: "64" }),
];
const albums = buildPermanentAlbums(clubs);
const catalog = { clubs, albums };
const obtained = "2026-12-26T10:00:00.000Z";

const nothing: RewardState = {
  streak: {
    day: 2,
    reward: { ingots: 20, boosters: 0 },
    status: "claimed",
  },
  giveaways: [],
  missions: [],
  welcomeMissions: [],
  collection: [],
  claimedAlbumIds: [],
  season: null,
};

const mission = (
  index: number,
  status: MissionProgress["status"],
): MissionProgress => ({
  mission: MISSION_POOL[index]!,
  progress: 0,
  status,
  isVip: false,
});

describe("pendingRewards", () => {
  it("ne propose rien quand tout est pris ou encore à gagner", () => {
    expect(
      pendingRewards(
        { ...nothing, missions: [mission(0, "locked"), mission(2, "claimed")] },
        catalog,
      ),
    ).toEqual([]);
  });

  it("commence par la série du jour, puis les cadeaux en cours", () => {
    const giveaway = (id: string) => ({
      id,
      title: `Cadeau ${id}`,
      reward: { ingots: 0, boosters: 1 },
      startsAt: 0,
      endsAt: 1,
    });
    expect(
      pendingRewards(
        {
          ...nothing,
          giveaways: [
            { giveaway: giveaway("noel"), status: "claimable" },
            { giveaway: giveaway("pris"), status: "claimed" },
          ],
          streak: {
            day: 3,
            reward: { ingots: 30, boosters: 0 },
            status: "claimable",
          },
        },
        catalog,
      ),
    ).toEqual([
      {
        key: "streak",
        title: "Jour 3",
        reward: { ingots: 30, boosters: 0 },
        source: { type: "streak" },
      },
      {
        key: "giveaway:noel",
        title: "Cadeau noel",
        reward: { ingots: 0, boosters: 1 },
        source: { type: "giveaway", giveawayId: "noel" },
      },
    ]);
  });

  it("propose les albums terminés qui n'ont pas été récompensés", () => {
    const rewards = pendingRewards(
      {
        ...nothing,
        collection: [
          {
            clubId: "a",
            rarity: "common",
            count: 1,
            firstObtainedAt: obtained,
          },
        ],
        claimedAlbumIds: ["departement-31"],
      },
      catalog,
    );
    // Restent le Top 14 et l'Occitanie ; « France » et la Pro D2 attendent « b ».
    expect(rewards.map(({ source }) => source)).toEqual([
      { type: "album", albumId: "division-top14" },
      { type: "album", albumId: "region-occ" },
    ]);
    expect(rewards[0]).toMatchObject({
      title: "Top 14",
      reward: { ingots: 20, boosters: 0 },
    });
  });

  it("propose chaque palier de saison atteint, voie payante seulement si elle est ouverte", () => {
    const season = { id: "s", title: "Hiver", startsAt: 0, endsAt: 100 };
    const log = {
      seasonId: "s",
      xp: 400,
      claimedFree: [1],
      claimedPremium: [],
    };
    const sources = (hasPremium: boolean) =>
      pendingRewards(
        { ...nothing, season: seasonProgress(season, log, hasPremium, 50) },
        catalog,
      ).map(({ source }) => source);

    expect(sources(false)).toEqual([
      { type: "season", tier: 2, track: "free" },
    ]);
    expect(sources(true)).toEqual([
      { type: "season", tier: 1, track: "premium" },
      { type: "season", tier: 2, track: "free" },
      { type: "season", tier: 2, track: "premium" },
    ]);
  });

  it("finit par les missions réussies", () => {
    expect(
      pendingRewards(
        {
          ...nothing,
          missions: [mission(0, "claimable"), mission(2, "locked")],
          streak: { ...nothing.streak, status: "claimable" },
        },
        catalog,
      ).map(({ title }) => title),
    ).toEqual(["Jour 2", "Ouvrir 2 boosters"]);
  });

  it("commence par la mission de bienvenue réussie", () => {
    expect(
      pendingRewards(
        {
          ...nothing,
          welcomeMissions: welcomeProgress({}, { hasOpenedBooster: true }),
          streak: { ...nothing.streak, status: "claimable" },
        },
        catalog,
      ).map(({ key, source }) => [key, source]),
    ).toEqual([
      [
        "welcome:first-booster",
        { type: "welcome", missionId: "first-booster" },
      ],
      ["streak", { type: "streak" }],
    ]);
  });
});
