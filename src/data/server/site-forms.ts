import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";

/** Durée de conservation annoncée sur le site (mentions légales). */
const RETENTION_MONTHS = 12;
/** Empreintes des visiteurs, pour la limite de débit : inutiles passé ce délai. */
const VISITOR_KEY_RETENTION_MS = 60 * 60 * 1000;
/** Demandes affichées au plus dans l'admin : à traiter, puis déjà traitées. */
const LISTED_PENDING = 100;
const LISTED_HANDLED = 20;
/** Dernières adresses affichées dans l'admin ; l'export les donne toutes. */
const LISTED_ENTRIES = 10;

interface NewSiteRequest {
  readonly kind: "partner" | "club";
  readonly organisation: string;
  readonly name: string;
  readonly role?: string;
  readonly topic?: string;
  readonly email: string;
  readonly message: string;
}

/** Inscrit une adresse ; si elle l'est déjà, son accord est renouvelé. */
export async function joinWaitlist(
  prisma: PrismaClient,
  email: string,
  consentVersion: string,
): Promise<void> {
  const consent = { consentVersion, createdAt: new Date() };
  await prisma.waitlistEntry.upsert({
    where: { email },
    create: { email, ...consent },
    update: consent,
  });
}

export async function saveRequest(
  prisma: PrismaClient,
  request: NewSiteRequest,
): Promise<void> {
  await prisma.siteRequest.create({ data: request });
}

/** Ce que l'admin voit d'un coup d'œil. */
export async function siteOverview(prisma: PrismaClient) {
  const [waitlist, latest, pending, waiting, handled] = await Promise.all([
    prisma.waitlistEntry.count(),
    prisma.waitlistEntry.findMany({
      orderBy: { createdAt: "desc" },
      take: LISTED_ENTRIES,
    }),
    prisma.siteRequest.count({ where: { handledAt: null } }),
    // La plus ancienne d'abord : un afflux ne cache pas ceux qui attendent.
    prisma.siteRequest.findMany({
      where: { handledAt: null },
      orderBy: { createdAt: "asc" },
      take: LISTED_PENDING,
    }),
    prisma.siteRequest.findMany({
      where: { handledAt: { not: null } },
      orderBy: { handledAt: "desc" },
      take: LISTED_HANDLED,
    }),
  ]);
  return { waitlist, latest, pending, requests: [...waiting, ...handled] };
}

export function listWaitlist(prisma: PrismaClient) {
  return prisma.waitlistEntry.findMany({ orderBy: { createdAt: "asc" } });
}

/** Retire une adresse à la demande de la personne ; vrai si elle y était. */
export async function leaveWaitlist(
  prisma: PrismaClient,
  email: string,
): Promise<boolean> {
  const { count } = await prisma.waitlistEntry.deleteMany({
    where: { email: email.trim().toLowerCase() },
  });
  return count > 0;
}

/** Marque une demande comme traitée, ou la rouvre (`null`). */
export async function setRequestHandled(
  prisma: PrismaClient,
  id: string,
  handledAt: Date | null,
): Promise<void> {
  await prisma.siteRequest.updateMany({ where: { id }, data: { handledAt } });
}

export async function deleteRequest(
  prisma: PrismaClient,
  id: string,
): Promise<void> {
  await prisma.siteRequest.deleteMany({ where: { id } });
}

/** Efface ce qui dépasse la durée de conservation ; renvoie le nombre de lignes. */
export async function purgeSiteForms(
  prisma: PrismaClient,
  now: Date,
): Promise<number> {
  const limit = new Date(now);
  limit.setUTCMonth(limit.getUTCMonth() - RETENTION_MONTHS);
  const where = { createdAt: { lt: limit } };
  const waitlist = await prisma.waitlistEntry.deleteMany({ where });
  const requests = await prisma.siteRequest.deleteMany({ where });
  await prisma.rateLimit.deleteMany({
    where: {
      key: { startsWith: "site:" },
      windowStart: { lt: new Date(now.getTime() - VISITOR_KEY_RETENTION_MS) },
    },
  });
  return waitlist.count + requests.count;
}
