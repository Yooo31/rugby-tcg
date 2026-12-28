import { albumProgress, type Album } from "./album";
import { albumRewardView } from "./album-reward";
import type { Club } from "./club";
import { ownedClubIds } from "./collection";
import type { PlayerSnapshot } from "./player";
import type { Reward } from "./reward";
import type { SeasonTrack } from "./season";
import type { WelcomeMissionId } from "./welcome-mission";

/** D'où vient une récompense : de quoi la récupérer. */
export type RewardSource =
  | { readonly type: "streak" }
  | { readonly type: "giveaway"; readonly giveawayId: string }
  | { readonly type: "album"; readonly albumId: string }
  | {
      readonly type: "season";
      readonly tier: number;
      readonly track: SeasonTrack;
    }
  | { readonly type: "mission"; readonly missionId: string }
  | { readonly type: "welcome"; readonly missionId: WelcomeMissionId };

/** Une récompense gagnée, qui n'attend plus qu'un geste du joueur. */
export interface PendingReward {
  /** Identifie la récompense d'un état du joueur à l'autre. */
  readonly key: string;
  readonly title: string;
  readonly reward: Reward;
  readonly source: RewardSource;
}

/** La part de l'état du joueur qui décide de ses récompenses. */
export type RewardState = Pick<
  PlayerSnapshot,
  | "streak"
  | "giveaways"
  | "collection"
  | "claimedAlbumIds"
  | "season"
  | "missions"
  | "welcomeMissions"
>;

interface RewardCatalog {
  readonly clubs: readonly Club[];
  readonly albums: readonly Album[];
}

/**
 * Tout ce que le joueur peut récupérer maintenant, dans l'ordre du panneau :
 * d'abord la bienvenue (le premier geste d'un nouveau joueur), puis ce qui
 * expire (série, cadeaux), les albums, les paliers de saison et les missions.
 */
export function pendingRewards(
  player: RewardState,
  catalog: RewardCatalog,
): PendingReward[] {
  return [
    ...welcomeRewards(player),
    ...streakRewards(player),
    ...giveawayRewards(player),
    ...albumRewards(player, catalog),
    ...seasonRewards(player),
    ...missionRewards(player),
  ];
}

function streakRewards({ streak }: RewardState): PendingReward[] {
  if (streak.status !== "claimable") return [];
  return [
    {
      key: "streak",
      title: `Jour ${streak.day}`,
      reward: streak.reward,
      source: { type: "streak" },
    },
  ];
}

function giveawayRewards({ giveaways }: RewardState): PendingReward[] {
  return giveaways
    .filter(({ status }) => status === "claimable")
    .map(({ giveaway: { id, title, reward } }) => ({
      key: `giveaway:${id}`,
      title,
      reward,
      source: { type: "giveaway", giveawayId: id },
    }));
}

function albumRewards(
  { collection, claimedAlbumIds }: RewardState,
  { albums, clubs }: RewardCatalog,
): PendingReward[] {
  const owned = ownedClubIds(collection);
  return albums.flatMap((album): PendingReward[] => {
    const { reward, status } = albumRewardView(
      album.id,
      albumProgress(album, clubs, owned),
      claimedAlbumIds,
    );
    if (status !== "claimable") return [];
    return [
      {
        key: `album:${album.id}`,
        title: album.title,
        reward,
        source: { type: "album", albumId: album.id },
      },
    ];
  });
}

const TRACKS: readonly SeasonTrack[] = ["free", "premium"];

function seasonRewards({ season }: RewardState): PendingReward[] {
  return (season?.tiers ?? []).flatMap((entry) =>
    TRACKS.filter((track) => entry[track].status === "claimable").map(
      (track): PendingReward => ({
        key: `season:${entry.tier}:${track}`,
        title: `Palier ${entry.tier}${track === "premium" ? ", voie payante" : ""}`,
        reward: entry[track].reward,
        source: { type: "season", tier: entry.tier, track },
      }),
    ),
  );
}

function missionRewards({ missions }: RewardState): PendingReward[] {
  return missions
    .filter(({ status }) => status === "claimable")
    .map(({ mission: { id, title, reward } }) => ({
      key: `mission:${id}`,
      title,
      reward,
      source: { type: "mission", missionId: id },
    }));
}

function welcomeRewards({ welcomeMissions }: RewardState): PendingReward[] {
  return welcomeMissions
    .filter(({ status }) => status === "claimable")
    .map(({ mission: { id, title, reward } }) => ({
      key: `welcome:${id}`,
      title,
      reward,
      source: { type: "welcome", missionId: id },
    }));
}
