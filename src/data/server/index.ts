import "server-only";
import { prisma } from "@/lib/db";
import { cleanSource } from "@/lib/source";
import type { RateLimiter } from "@/lib/rate-limit";
import { CLUB_CATALOG } from "../catalog";
import type { LeaderboardRepository, PlayerRepository } from "../repositories";
import { postgresPlayerRepository } from "./player-repository";

export { SeasonOverlapError, type AdminSeason } from "./admin";
export { PromotionTooCloseError } from "./promotions";
export type { CreditOutcome } from "./purchases";
export type { CampaignKind } from "./site-emails";
import { createPrismaLeaderboard } from "./leaderboard";
import { createPostgresRateLimiter } from "./rate-limit";
import {
  referralCodeSchema,
  usernameSchema,
  type PurchaseProduct,
} from "@/domain";
import { ensurePlayerRow, isUniqueViolation } from "./prisma-store";

/**
 * Dépôt du joueur `playerId`, arbitré par le serveur : état en base, heure du
 * serveur, tirage cryptographique.
 *
 * `playerId` doit venir de la session vérifiée (`requireAuthUser`), jamais
 * d'une donnée envoyée par le navigateur.
 *
 * Les clubs viennent du catalogue versionné, le même qui remplit la table
 * `clubs` (`pnpm db:seed`) : après un `pnpm clubs:import`, relancer le seed.
 */
export function createServerPlayerRepository(
  playerId: string,
): PlayerRepository {
  return postgresPlayerRepository(prisma, playerId);
}

/** Limite de débit partagée par toutes les instances du serveur. */
export function createServerRateLimiter(options: {
  readonly limit: number;
  readonly windowMs: number;
}): RateLimiter {
  return createPostgresRateLimiter(prisma, options);
}

/** Classement vu par le joueur `playerId` (venu de la session vérifiée). */
export function createServerLeaderboard(
  playerId: string,
): LeaderboardRepository {
  return createPrismaLeaderboard(prisma, playerId);
}

/**
 * Crée la ligne `players` d'un utilisateur à sa première venue (sans effet
 * ensuite). `desiredUsername`, choisi à l'inscription, devient son pseudo s'il
 * n'en a pas encore et que personne ne l'a pris entre-temps ; sinon le jeu le
 * lui redemandera.
 */
export async function ensurePlayer(
  playerId: string,
  signup: {
    readonly username?: string | null;
    readonly referralCode?: string | null;
    readonly source?: string | null;
  } = {},
): Promise<void> {
  const created = await ensurePlayerRow(prisma, playerId);
  // Le parrainage ne s'applique qu'à la création du joueur, jamais après coup.
  const code = referralCodeSchema.safeParse(signup.referralCode).data;
  if (created && code) await referral.applyReferral(prisma, playerId, code);
  const source = cleanSource(signup.source);
  if (created && source)
    await prisma.player.update({ where: { id: playerId }, data: { source } });

  const username = usernameSchema.safeParse(signup.username).data;
  if (!username) return;
  try {
    await prisma.player.updateMany({
      where: { id: playerId, username: null },
      data: { username },
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
  }
}

/** Le pseudo est-il libre (sans tenir compte de la casse) ? */
export async function isUsernameAvailable(username: string): Promise<boolean> {
  const taken = await prisma.player.count({
    where: { username: { equals: username, mode: "insensitive" } },
  });
  return taken === 0;
}

// Administration : chaque appelant doit d'abord vérifier les droits
// (`requireAdmin` dans @/features/admin/server).
import * as admin from "./admin";

export const adminData = {
  searchPlayers: (query: string) => admin.searchPlayers(prisma, query),
  getPlayerDetail: (playerId: string) =>
    admin.getPlayerDetail(prisma, playerId),
  adjustPlayer: (
    playerId: string,
    adjustment: Parameters<typeof admin.adjustPlayer>[2],
    adminEmail: string,
  ) => admin.adjustPlayer(prisma, playerId, adjustment, adminEmail),
  gameStats: () => admin.gameStats(prisma, new Date()),
  catalogStatus: () => admin.catalogStatus(prisma),
  activityData: () => admin.activityData(prisma),
  resetUsername: (playerId: string) => admin.resetUsername(prisma, playerId),
  listGiveaways: () => admin.listGiveaways(prisma),
  createGiveaway: (giveaway: admin.NewGiveaway, adminEmail: string) =>
    admin.createGiveaway(prisma, giveaway, adminEmail),
  endGiveaway: (giveawayId: string) =>
    admin.endGiveaway(prisma, giveawayId, new Date()),
  listSeasons: () => admin.listSeasons(prisma),
  createSeason: (season: admin.NewSeason, adminEmail: string) =>
    admin.createSeason(prisma, season, adminEmail),
  endSeason: (seasonId: string) =>
    admin.endSeason(prisma, seasonId, new Date()),
  grantSeasonPass: (playerId: string, seasonId: string, adminEmail: string) =>
    admin.grantSeasonPass(prisma, playerId, seasonId, adminEmail),
  /** Indicateurs de revenu du mois en cours et du précédent (heure de Paris). */
  revenueData: () => {
    const now = new Date();
    const today = toDayKey(now);
    const months = [parisMonth(today), parisMonth(today, -1)].map(
      ({ key, start, end }) => ({
        key,
        start: new Date(start),
        end: new Date(end),
      }),
    );
    return revenue.revenueData(prisma, months, now);
  },
  listPromotions: () => promotions.listPromotions(prisma),
  createPromotion: (promotion: promotions.NewPromotion, adminEmail: string) =>
    promotions.createPromotion(prisma, promotion, adminEmail, new Date()),
  endPromotion: (promotionId: string) =>
    promotions.endPromotion(prisma, promotionId, new Date()),
  grantVip: (playerId: string, adminEmail: string) =>
    admin.grantVip(prisma, playerId, adminEmail, new Date()),
  siteOverview: () => siteForms.siteOverview(prisma),
  campaignOverview: () => siteEmails.campaignOverview(prisma),
  launchCampaign: (kind: siteEmails.CampaignKind) =>
    siteEmails.launchCampaign(prisma, kind, new Date()),
  listWaitlist: () => siteForms.listWaitlist(prisma),
  leaveWaitlist: (email: string) => siteForms.leaveWaitlist(prisma, email),
  setSiteRequestHandled: (id: string, isHandled: boolean) =>
    siteForms.setRequestHandled(prisma, id, isHandled ? new Date() : null),
  deleteSiteRequest: (id: string) => siteForms.deleteRequest(prisma, id),
};

/**
 * Paiements : à n'appeler que depuis le webhook Stripe signé. `playerId`
 * vient du paiement créé côté serveur pour la session, jamais du navigateur.
 */
export const paymentData = {
  credit: (
    playerId: string,
    product: PurchaseProduct,
    reference: string,
    priceCents: number,
  ) =>
    purchases.creditPurchase(
      prisma,
      playerId,
      product,
      reference,
      new Date(),
      priceCents,
    ),
  revoke: (reference: string) => purchases.revokePurchase(prisma, reference),
};
import * as purchases from "./purchases";
import * as revenue from "./revenue";
import * as promotions from "./promotions";
import { parisMonth, toDayKey } from "@/lib/dates";

/** Suppression et export d'un compte (RGPD) : `userId` vient de la session vérifiée. */
export const accountData = {
  delete: (userId: string) => account.deleteAccount(prisma, userId),
  export: (userId: string) => account.exportAccount(prisma, userId),
  /** Tâche planifiée : supprime les comptes inactifs depuis deux ans. */
  deleteInactive: () => account.deleteInactiveAccounts(prisma, new Date()),
};
import * as account from "./account";

/** Parrainage : `playerId` vient toujours de la session vérifiée. */
export const referralData = {
  summary: (playerId: string) => referral.referralSummary(prisma, playerId),
  codeExists: (code: string) => referral.referralCodeExists(prisma, code),
  settle: (playerId: string) => referral.settleReferral(prisma, playerId),
};
import * as referral from "./referral";

/** Notifications : abonnements du joueur (`playerId` de la session) et envoi planifié. */
export const notificationData = {
  subscribe: (playerId: string, target: notifications.PushTarget) =>
    notifications.saveSubscription(prisma, playerId, target),
  unsubscribe: (playerId: string, endpoint: string) =>
    notifications.deleteSubscription(prisma, playerId, endpoint),
  /** `null` si les clés VAPID manquent. */
  sendDue: async () => {
    const sender = createWebPushSender();
    if (!sender) return null;
    return notifications.sendDueNotifications(prisma, sender, new Date());
  },
};
import * as notifications from "./notifications";
import { createWebPushSender } from "./web-push";

/** Formulaires du site public : visiteurs sans compte, saisie déjà validée. */
export const siteData = {
  joinWaitlist: (
    email: string,
    consentVersion: string,
    source: string | null,
  ) => siteForms.joinWaitlist(prisma, email, consentVersion, source),
  saveRequest: (request: Parameters<typeof siteForms.saveRequest>[1]) =>
    siteForms.saveRequest(prisma, request),
  /** Tâche planifiée : applique la durée de conservation. */
  purge: () => siteForms.purgeSiteForms(prisma, new Date()),
};
import * as siteForms from "./site-forms";

/** E-mails du site public : ce qui reste à envoyer, et ce qui l'a été. */
export const siteEmailData = {
  unsentConfirmations: (limit: number) =>
    siteEmails.unsentConfirmations(prisma, limit),
  claimConfirmation: (email: string) =>
    siteEmails.claimConfirmation(prisma, email, new Date()),
  releaseConfirmation: (email: string) =>
    siteEmails.releaseConfirmation(prisma, email),
  /** `token` vient du lien reçu par e-mail : lui seul prouve l'accès à la boîte. */
  confirm: (token: string) =>
    siteEmails.confirmWaitlist(prisma, token, new Date()),
  leave: (token: string) => siteEmails.leaveWaitlistByToken(prisma, token),
  budget: () => siteEmails.waitlistEmailBudget(prisma, new Date()),
  claimRequestAlerts: () => siteEmails.claimRequestAlerts(prisma, new Date()),
  releaseRequestAlerts: (ids: readonly string[]) =>
    siteEmails.releaseRequestAlerts(prisma, ids),
  canAcknowledge: (email: string) =>
    siteEmails.canAcknowledge(prisma, email, new Date()),
  nextRecipients: (limit: number) => siteEmails.nextRecipients(prisma, limit),
  claimSend: (kind: siteEmails.CampaignKind, email: string) =>
    siteEmails.claimSend(prisma, kind, email, new Date()),
  settleSend: (
    kind: siteEmails.CampaignKind,
    email: string,
    status: "sent" | "refused" | null,
  ) => siteEmails.settleSend(prisma, kind, email, status),
  firstLaunch: () => siteEmails.firstLaunch(prisma),
  removeBlocked: (emails: readonly string[]) =>
    siteEmails.removeBlocked(prisma, emails),
};
import * as siteEmails from "./site-emails";

/** Le joueur possède-t-il ce club dans cette rareté ? (partage d'une carte) */
export async function ownsCard(
  playerId: string,
  clubId: string,
  rarity: string,
): Promise<boolean> {
  const card = await prisma.ownedCard.findUnique({
    where: { playerId_clubId_rarity: { playerId, clubId, rarity } },
    select: { count: true },
  });
  return card !== null;
}

/** Club du catalogue par identifiant (pour les routes qui reçoivent un identifiant). */
export function catalogClub(clubId: string) {
  return CLUB_CATALOG.find((club) => club.id === clubId) ?? null;
}
