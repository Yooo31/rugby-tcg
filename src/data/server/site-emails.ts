import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import { LAUNCH_AT } from "@/lib/launch";
import { isUniqueViolation } from "./prisma-store";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** Validité du lien de confirmation, annoncée dans l'e-mail. */
const CONFIRMATION_VALIDITY_MS = 7 * DAY_MS;
/** Liens de confirmation envoyés au plus à une adresse qui n'y répond pas. */
const MAX_CONFIRMATIONS = 3;
/**
 * Plafonds par 24 heures. Brevo offre 300 e-mails par jour, comptes des joueurs
 * compris (inscription, mot de passe) : ces plafonds leur en laissent toujours.
 * Séparés, pour qu'un robot qui remplit le formulaire ne bloque pas la sortie.
 */
export const DAILY_CONFIRMATIONS = 80;
export const DAILY_CAMPAIGN_EMAILS = 150;
const DAILY_ACKNOWLEDGEMENTS = 20;
const DAILY_ALERTS = 15;
/** Entre deux alertes à l'administrateur : les demandes suivantes sont regroupées. */
const ALERT_INTERVAL_MS = 10 * 60 * 1000;

export type CampaignKind = "date" | "release";

const dayBefore = (now: Date) => new Date(now.getTime() - DAY_MS);

/** Pré-inscrits à qui le lien de confirmation n'est jamais parti. */
export function unsentConfirmations(prisma: PrismaClient, limit: number) {
  return prisma.waitlistEntry.findMany({
    where: {
      confirmedAt: null,
      confirmationSentAt: null,
      confirmationCount: { lt: MAX_CONFIRMATIONS },
    },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { email: true },
  });
}

/**
 * Réserve l'envoi du lien à `email` et rend son jeton. `null` si l'adresse est
 * déjà confirmée, a reçu le lien depuis moins d'un jour, ou n'y a jamais
 * répondu : le formulaire ne doit pas servir à harceler quelqu'un.
 */
export async function claimConfirmation(
  prisma: PrismaClient,
  email: string,
  now: Date,
): Promise<string | null> {
  const [entry] = await prisma.waitlistEntry.updateManyAndReturn({
    where: {
      email,
      confirmedAt: null,
      confirmationCount: { lt: MAX_CONFIRMATIONS },
      OR: [
        { confirmationSentAt: null },
        { confirmationSentAt: { lt: dayBefore(now) } },
      ],
    },
    data: { confirmationSentAt: now, confirmationCount: { increment: 1 } },
    select: { token: true },
  });
  return entry?.token ?? null;
}

/**
 * Le lien n'est pas arrivé : la tâche planifiée réessaiera. `wasSent` vaut faux
 * quand rien n'est parti ; dans le doute, l'essai reste compté.
 */
export async function releaseConfirmation(
  prisma: PrismaClient,
  email: string,
  wasSent: boolean,
): Promise<void> {
  await prisma.waitlistEntry.updateMany({
    where: { email, confirmedAt: null },
    data: {
      confirmationSentAt: null,
      ...(wasSent ? {} : { confirmationCount: { decrement: 1 } }),
    },
  });
}

/** Confirme l'adresse du jeton ; faux si le lien est inconnu ou trop vieux. */
export async function confirmWaitlist(
  prisma: PrismaClient,
  token: string,
  now: Date,
): Promise<boolean> {
  const { count } = await prisma.waitlistEntry.updateMany({
    where: {
      token,
      confirmedAt: null,
      confirmationSentAt: {
        gte: new Date(now.getTime() - CONFIRMATION_VALIDITY_MS),
      },
    },
    data: { confirmedAt: now },
  });
  if (count > 0) return true;
  // Un second clic n'est pas une erreur.
  const confirmed = await prisma.waitlistEntry.count({
    where: { token, confirmedAt: { not: null } },
  });
  return confirmed > 0;
}

export async function leaveWaitlistByToken(
  prisma: PrismaClient,
  token: string,
): Promise<void> {
  await prisma.waitlistEntry.deleteMany({ where: { token } });
}

/** Ce que l'on peut encore envoyer sur 24 heures. */
export async function waitlistEmailBudget(prisma: PrismaClient, now: Date) {
  const since = { gt: dayBefore(now) };
  const [confirmations, sends] = await Promise.all([
    prisma.waitlistEntry.count({ where: { confirmationSentAt: since } }),
    prisma.campaignSend.count({ where: { sentAt: since } }),
  ]);
  return {
    confirmations: Math.max(0, DAILY_CONFIRMATIONS - confirmations),
    campaigns: Math.max(0, DAILY_CAMPAIGN_EMAILS - sends),
  };
}

/**
 * Réserve les demandes pas encore signalées à l'administrateur. Aucune si une
 * alerte vient de partir ou s'il y en a déjà eu trop aujourd'hui : elles
 * attendront la suivante.
 */
export async function claimRequestAlerts(prisma: PrismaClient, now: Date) {
  const alerts = await prisma.siteRequest.groupBy({
    by: ["alertedAt"],
    where: { alertedAt: { gt: dayBefore(now) } },
    orderBy: { alertedAt: "desc" },
  });
  const last = alerts[0]?.alertedAt?.getTime() ?? 0;
  if (alerts.length >= DAILY_ALERTS || now.getTime() - last < ALERT_INTERVAL_MS)
    return [];
  return prisma.siteRequest.updateManyAndReturn({
    where: { alertedAt: null },
    data: { alertedAt: now },
  });
}

export async function releaseRequestAlerts(
  prisma: PrismaClient,
  ids: readonly string[],
): Promise<void> {
  await prisma.siteRequest.updateMany({
    where: { id: { in: [...ids] } },
    data: { alertedAt: null },
  });
}

/** Un seul accusé par adresse et par jour, et plus aucun en cas d'afflux. */
export async function canAcknowledge(
  prisma: PrismaClient,
  email: string,
  now: Date,
): Promise<boolean> {
  const createdAt = { gt: dayBefore(now) };
  const [mine, all] = await Promise.all([
    prisma.siteRequest.count({ where: { email, createdAt } }),
    prisma.siteRequest.count({ where: { createdAt } }),
  ]);
  return mine === 1 && all <= DAILY_ACKNOWLEDGEMENTS;
}

/** Lance un e-mail vers les pré-inscrits ; faux s'il l'est déjà. */
export async function launchCampaign(
  prisma: PrismaClient,
  kind: CampaignKind,
  now: Date,
): Promise<boolean> {
  try {
    await prisma.campaign.create({ data: { kind, launchedAt: now } });
    return true;
  } catch (error) {
    if (isUniqueViolation(error)) return false;
    throw error;
  }
}

/** Personnes confirmées qui n'ont pas encore cet e-mail. */
function awaiting(kind: string, launchedAt: Date) {
  return {
    confirmedAt:
      // La sortie concerne aussi ceux qui confirment après le lancement. La
      // date, elle, est déjà sur le site quand ils s'inscrivent.
      kind === "date" ? { lte: launchedAt } : { not: null },
    sends: { none: { kind } },
  };
}

export async function campaignOverview(prisma: PrismaClient) {
  const [confirmed, campaigns, statuses] = await Promise.all([
    prisma.waitlistEntry.count({ where: { confirmedAt: { not: null } } }),
    prisma.campaign.findMany(),
    prisma.campaignSend.groupBy({ by: ["kind", "status"], _count: true }),
  ]);
  const launched = await Promise.all(
    campaigns.map(async ({ kind, launchedAt }) => {
      const count = (status: string) =>
        statuses.find((row) => row.kind === kind && row.status === status)
          ?._count ?? 0;
      return {
        kind,
        launchedAt,
        sent: count("sent"),
        refused: count("refused"),
        unanswered: count("sending"),
        remaining: await prisma.waitlistEntry.count({
          where: awaiting(kind, launchedAt),
        }),
      };
    }),
  );
  return { confirmed, launched };
}

/**
 * Prochains destinataires des e-mails lancés. Une fois le jeu sorti, annoncer
 * sa date n'a plus de sens : les retardataires n'ont que l'e-mail de sortie.
 */
export async function nextRecipients(
  prisma: PrismaClient,
  limit: number,
  now: Date,
) {
  const campaigns = await prisma.campaign.findMany({
    where: now >= new Date(LAUNCH_AT) ? { kind: "release" } : {},
  });
  const recipients: { kind: CampaignKind; email: string; token: string }[] = [];
  for (const { kind, launchedAt } of campaigns) {
    const take = limit - recipients.length;
    if (take <= 0) break;
    const entries = await prisma.waitlistEntry.findMany({
      where: awaiting(kind, launchedAt),
      orderBy: { createdAt: "asc" },
      take,
      select: { email: true, token: true },
    });
    recipients.push(
      ...entries.map((entry) => ({ ...entry, kind: kind as CampaignKind })),
    );
  }
  return recipients;
}

/**
 * Réserve un envoi. Faux si un autre passage l'a pris, ou si la personne s'est
 * désinscrite entre-temps.
 */
export async function claimSend(
  prisma: PrismaClient,
  kind: CampaignKind,
  email: string,
  now: Date,
): Promise<boolean> {
  const inserted = await prisma.$executeRaw`
    INSERT INTO campaign_sends (kind, email, sent_at)
    SELECT ${kind}, email, ${now} FROM waitlist
    WHERE email = ${email} AND confirmed_at IS NOT NULL
    ON CONFLICT DO NOTHING`;
  return inserted > 0;
}

/** Note le résultat ; `null` : rien n'est parti, l'envoi sera refait. */
export async function settleSend(
  prisma: PrismaClient,
  kind: CampaignKind,
  email: string,
  status: "sent" | "refused" | null,
): Promise<void> {
  if (status === null)
    await prisma.campaignSend.deleteMany({ where: { kind, email } });
  else
    await prisma.campaignSend.updateMany({
      where: { kind, email },
      data: { status },
    });
}

/** Premier lancement, ou `null` : avant lui, aucune adresse n'est à retirer. */
export async function firstLaunch(prisma: PrismaClient): Promise<Date | null> {
  const first = await prisma.campaign.findFirst({
    orderBy: { launchedAt: "asc" },
  });
  return first?.launchedAt ?? null;
}

/** Retire les adresses inexistantes ou qui nous ont signalés comme spam. */
export async function removeBlocked(
  prisma: PrismaClient,
  emails: readonly string[],
): Promise<void> {
  if (emails.length > 0)
    await prisma.waitlistEntry.deleteMany({
      where: { email: { in: [...emails] } },
    });
}
