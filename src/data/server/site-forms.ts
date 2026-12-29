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
/** Provenances affichées : un nom vient du lien, n'importe qui peut en inventer. */
const LISTED_SOURCES = 30;

interface NewSiteRequest {
  readonly kind: "partner" | "club";
  readonly organisation: string;
  readonly name: string;
  readonly role?: string;
  readonly topic?: string;
  readonly email: string;
  readonly message: string;
}

/**
 * Inscrit une adresse ; si elle l'est déjà, son accord est renouvelé et sa
 * première provenance gardée.
 */
export async function joinWaitlist(
  prisma: PrismaClient,
  email: string,
  consentVersion: string,
  source: string | null = null,
): Promise<void> {
  const consent = { consentVersion, createdAt: new Date() };
  await prisma.waitlistEntry.upsert({
    where: { email },
    create: { email, source, ...consent },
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
  const [
    waitlist,
    latest,
    pending,
    waiting,
    handled,
    entrySources,
    playerSources,
  ] = await Promise.all([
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
    prisma.waitlistEntry.groupBy({ by: ["source"], _count: true }),
    prisma.player.groupBy({ by: ["source"], _count: true }),
  ]);
  return {
    waitlist,
    latest,
    pending,
    requests: [...waiting, ...handled],
    sources: mergeSources(entrySources, playerSources),
  };
}

interface SourceCount {
  readonly source: string | null;
  readonly _count: number;
}

/** Une ligne par provenance, celles qui amènent le plus de monde en tête. */
function mergeSources(
  entries: readonly SourceCount[],
  players: readonly SourceCount[],
) {
  const rows = new Map<
    string | null,
    { source: string | null; entries: number; players: number }
  >();
  const add = (
    { source, _count }: SourceCount,
    column: "entries" | "players",
  ) => {
    const row = rows.get(source) ?? { source, entries: 0, players: 0 };
    rows.set(source, { ...row, [column]: _count });
  };
  entries.forEach((count) => add(count, "entries"));
  players.forEach((count) => add(count, "players"));
  return [...rows.values()]
    .sort((a, b) => b.entries + b.players - (a.entries + a.players))
    .slice(0, LISTED_SOURCES);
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
