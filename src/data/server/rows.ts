import {
  boosterReserveSchema,
  missionLogSchema,
  seasonLogSchema,
  ownedCardSchema,
  ownedSpecialCardSchema,
  parseEquipped,
  parseOwnedCosmetics,
  streakSchema,
  walletSchema,
  welcomeMarkSchema,
  welcomeMissionIdSchema,
  type MissionLog,
  type OwnedCard,
  type SeasonLog,
  type WelcomeLog,
  type WelcomeMark,
  type WelcomeMissionId,
} from "@/domain";
import type { PlayerEvent, PlayerRecord } from "../player/repository";

/**
 * Passage entre les lignes de la base et l'état du joueur du domaine.
 * Pur, donc testé sans base ; les requêtes vivent dans `prisma-store.ts`.
 */

interface PlayerRow {
  readonly username: string | null;
  readonly ingots: number;
  readonly bonusBoosters: number;
  readonly reserveCount: number | null;
  readonly reserveSince: Date | null;
  readonly streakCount: number;
  readonly streakLastDay: string | null;
  /** Cosmétiques équipés ; nuls pour ceux de départ. */
  readonly cardBack: string | null;
  readonly cardFrame: string | null;
  readonly albumTheme: string | null;
  readonly vipBoosterAt: Date | null;
}

interface OwnedCardRow {
  readonly clubId: string;
  readonly rarity: string;
  readonly count: number;
  readonly firstObtainedAt: Date;
}

interface OwnedSpecialCardRow {
  readonly specialId: string;
  readonly count: number;
  readonly firstObtainedAt: Date;
}

interface MissionLogRow {
  readonly day: string;
  /** Colonne JSON : validée à la lecture. */
  readonly progress: unknown;
  readonly claimed: readonly string[];
}

export interface PlayerRows {
  readonly player: PlayerRow;
  readonly ownedCards: readonly OwnedCardRow[];
  readonly ownedSpecialCards: readonly OwnedSpecialCardRow[];
  readonly missionLog: MissionLogRow | null;
  readonly claimedAlbumIds: readonly string[];
  readonly claimedGiveawayIds: readonly string[];
  readonly ownedCosmeticIds: readonly string[];
  readonly seasonLog: SeasonLogRow | null;
  /** Saisons dont le joueur a la voie payante. */
  readonly seasonPassIds: readonly string[];
  /** Périodes de pass VIP. */
  readonly vipMemberships: readonly VipMembershipRow[];
  /** L'offre de bienvenue a déjà été achetée. */
  readonly welcomeOfferTaken: boolean;
  /** Missions de bienvenue notées. */
  readonly welcomeMissions: readonly WelcomeMissionRow[];
}

interface WelcomeMissionRow {
  readonly missionId: string;
  readonly status: string;
}

/**
 * Lignes des missions de bienvenue → journal. Une mission retirée du jeu ou
 * un état inconnu est ignoré, sans bloquer le joueur.
 */
function welcomeLogFromRows(rows: readonly WelcomeMissionRow[]): WelcomeLog {
  const log: Partial<Record<WelcomeMissionId, WelcomeMark>> = {};
  for (const { missionId, status } of rows) {
    const id = welcomeMissionIdSchema.safeParse(missionId).data;
    const mark = welcomeMarkSchema.safeParse(status).data;
    if (id && mark) log[id] = mark;
  }
  return log;
}

interface VipMembershipRow {
  readonly startsAt: Date;
  readonly endsAt: Date;
}

interface SeasonLogRow {
  readonly seasonId: string;
  readonly xp: number;
  readonly claimedFree: readonly number[];
  readonly claimedPremium: readonly number[];
}

/** Lignes de la base → état du joueur. Une ligne invalide est une erreur franche. */
export function recordFromRows(rows: PlayerRows): PlayerRecord {
  const { player } = rows;
  const reserve =
    player.reserveCount === null || player.reserveSince === null
      ? null
      : boosterReserveSchema.parse({
          count: player.reserveCount,
          since: player.reserveSince.getTime(),
        });

  // Un journal illisible ne doit pas bloquer le joueur : il repart du jour vierge.
  const missions = rows.missionLog
    ? (missionLogSchema.safeParse({
        day: rows.missionLog.day,
        progress: rows.missionLog.progress,
        claimed: rows.missionLog.claimed,
      }).data ?? null)
    : null;

  return {
    username: player.username,
    collection: rows.ownedCards.map((card) =>
      ownedCardSchema.parse({
        clubId: card.clubId,
        rarity: card.rarity,
        count: card.count,
        firstObtainedAt: card.firstObtainedAt.toISOString(),
      }),
    ),
    specialCards: rows.ownedSpecialCards.map((card) =>
      ownedSpecialCardSchema.parse({
        id: card.specialId,
        count: card.count,
        firstObtainedAt: card.firstObtainedAt.toISOString(),
      }),
    ),
    reserve,
    wallet: walletSchema.parse({
      ingots: player.ingots,
      bonusBoosters: player.bonusBoosters,
    }),
    missions,
    claimedAlbumIds: [...rows.claimedAlbumIds],
    claimedGiveawayIds: [...rows.claimedGiveawayIds],
    streak: streakSchema.parse({
      count: player.streakCount,
      lastDay: player.streakLastDay,
    }),
    // Un cosmétique retiré du catalogue est ignoré, sans bloquer le joueur.
    ownedCosmetics: parseOwnedCosmetics(rows.ownedCosmeticIds),
    equippedCosmetics: parseEquipped({
      "card-back": player.cardBack,
      "card-frame": player.cardFrame,
      "album-theme": player.albumTheme,
    }),
    season: rows.seasonLog
      ? seasonLogSchema.parse({
          seasonId: rows.seasonLog.seasonId,
          xp: rows.seasonLog.xp,
          claimedFree: [...rows.seasonLog.claimedFree],
          claimedPremium: [...rows.seasonLog.claimedPremium],
        })
      : null,
    seasonPasses: [...rows.seasonPassIds],
    vipMemberships: rows.vipMemberships.map(({ startsAt, endsAt }) => ({
      startsAt: startsAt.getTime(),
      endsAt: endsAt.getTime(),
    })),
    vipBoosterAt: player.vipBoosterAt?.getTime() ?? null,
    welcomeOfferTaken: rows.welcomeOfferTaken,
    welcomeMissions: welcomeLogFromRows(rows.welcomeMissions),
  };
}

/** Écritures à faire pour passer de l'état `before` à l'état `after`. */
export interface PlayerWrites {
  /** Nouvelles valeurs de la ligne `players`, ou `null` si rien n'a changé. */
  readonly player: PlayerRow | null;
  /** Cartes nouvelles ou dont le nombre d'exemplaires a changé. */
  readonly cards: readonly OwnedCardRow[];
  /** Cartes spéciales nouvelles ou dont le nombre d'exemplaires a changé. */
  readonly specialCards: readonly OwnedSpecialCardRow[];
  readonly missionLog: MissionLog | null;
  /** Avancement de saison à réécrire, ou `null` s'il n'a pas changé. */
  readonly seasonLog: SeasonLog | null;
  readonly newClaimedAlbumIds: readonly string[];
  readonly newClaimedGiveawayIds: readonly string[];
  readonly newCosmeticIds: readonly string[];
  /** Missions de bienvenue dont l'état a changé (récupérées). */
  readonly welcomeMissions: readonly WelcomeMissionRow[];
}

const cardKey = (card: Pick<OwnedCard, "clubId" | "rarity">) =>
  `${card.clubId}:${card.rarity}`;

function toPlayerRow(record: PlayerRecord): PlayerRow {
  return {
    username: record.username,
    ingots: record.wallet.ingots,
    bonusBoosters: record.wallet.bonusBoosters,
    reserveCount: record.reserve?.count ?? null,
    reserveSince: record.reserve ? new Date(record.reserve.since) : null,
    streakCount: record.streak.count,
    streakLastDay: record.streak.lastDay,
    cardBack: record.equippedCosmetics["card-back"],
    cardFrame: record.equippedCosmetics["card-frame"],
    albumTheme: record.equippedCosmetics["album-theme"],
    vipBoosterAt:
      record.vipBoosterAt === null ? null : new Date(record.vipBoosterAt),
  };
}

const samePlayerRow = (a: PlayerRow, b: PlayerRow) =>
  a.username === b.username &&
  a.ingots === b.ingots &&
  a.bonusBoosters === b.bonusBoosters &&
  a.reserveCount === b.reserveCount &&
  a.streakCount === b.streakCount &&
  a.streakLastDay === b.streakLastDay &&
  a.cardBack === b.cardBack &&
  a.cardFrame === b.cardFrame &&
  a.albumTheme === b.albumTheme &&
  a.vipBoosterAt?.getTime() === b.vipBoosterAt?.getTime() &&
  a.reserveSince?.getTime() === b.reserveSince?.getTime();

/**
 * Ne réécrit que ce qui a changé. Le domaine n'enlève jamais une carte ni un
 * album récupéré, ni un cosmétique : seuls des ajouts et des mises à jour sont
 * prévus. Un nombre d'exemplaires peut baisser (recyclage), jamais sous 1.
 */
export function recordChanges(
  before: PlayerRecord,
  after: PlayerRecord,
): PlayerWrites {
  const playerBefore = toPlayerRow(before);
  const playerAfter = toPlayerRow(after);

  const countsBefore = new Map(
    before.collection.map((card) => [cardKey(card), card.count]),
  );
  const cards = after.collection
    .filter((card) => countsBefore.get(cardKey(card)) !== card.count)
    .map((card) => ({
      clubId: card.clubId,
      rarity: card.rarity,
      count: card.count,
      firstObtainedAt: new Date(card.firstObtainedAt),
    }));

  const specialBefore = new Map(
    before.specialCards.map((card) => [card.id, card.count]),
  );
  const specialCards = after.specialCards
    .filter((card) => specialBefore.get(card.id) !== card.count)
    .map((card) => ({
      specialId: card.id,
      count: card.count,
      firstObtainedAt: new Date(card.firstObtainedAt),
    }));

  const missionsChanged =
    JSON.stringify(before.missions) !== JSON.stringify(after.missions);

  const claimedBefore = new Set(before.claimedAlbumIds);
  const giveawaysBefore = new Set(before.claimedGiveawayIds);
  const cosmeticsBefore = new Set(before.ownedCosmetics);

  return {
    player: samePlayerRow(playerBefore, playerAfter) ? null : playerAfter,
    cards,
    specialCards,
    missionLog: missionsChanged ? after.missions : null,
    seasonLog:
      JSON.stringify(before.season) !== JSON.stringify(after.season)
        ? after.season
        : null,
    newClaimedAlbumIds: after.claimedAlbumIds.filter(
      (albumId) => !claimedBefore.has(albumId),
    ),
    newClaimedGiveawayIds: after.claimedGiveawayIds.filter(
      (giveawayId) => !giveawaysBefore.has(giveawayId),
    ),
    newCosmeticIds: after.ownedCosmetics.filter(
      (cosmeticId) => !cosmeticsBefore.has(cosmeticId),
    ),
    welcomeMissions: welcomeMissionIdSchema.options.flatMap((missionId) => {
      const status = after.welcomeMissions[missionId];
      return status && status !== before.welcomeMissions[missionId]
        ? [{ missionId, status }]
        : [];
    }),
  };
}

/**
 * Lingots gagnés ou dépensés par une action, pour les indicateurs de l'admin.
 * Une action fait l'un ou l'autre, jamais les deux. Un achat et une
 * correction de l'admin ne comptent pas : ils ont leur propre journal.
 */
export function ingotFlow(
  before: PlayerRecord,
  after: PlayerRecord,
  events: readonly PlayerEvent[],
): { readonly earned: number; readonly spent: number } {
  const delta = after.wallet.ingots - before.wallet.ingots;
  const isExternal = events.some(
    ({ type }) => type === "ingots-purchased" || type === "admin-adjusted",
  );
  if (isExternal || delta === 0) return { earned: 0, spent: 0 };
  return delta > 0 ? { earned: delta, spent: 0 } : { earned: 0, spent: -delta };
}
