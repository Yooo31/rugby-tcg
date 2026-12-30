import { createTestPrisma } from "@/test/db";
import {
  deleteRequest,
  joinWaitlist,
  leaveWaitlist,
  listWaitlist,
  purgeSiteForms,
  saveRequest,
  setRequestHandled,
  siteOverview,
} from "./site-forms";

const prisma = createTestPrisma();

/** Les limites du formulaire (`features/site-forms/lib/schemas.ts`), que la base répète. */
const MAX_EMAIL_LENGTH = 254;
const MAX_FIELD_LENGTH = 120;
const MAX_MESSAGE_LENGTH = 2000;

const PARTNER = {
  kind: "partner",
  organisation: "Marque",
  name: "Paul",
  email: "paul@marque.fr",
  message: "Bonjour",
} as const;

beforeEach(async () => {
  await prisma.waitlistEntry.deleteMany();
  await prisma.siteRequest.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe("pré-inscrits", () => {
  it("n'inscrit une adresse qu'une fois, renouvelle son accord et la retire sur demande", async () => {
    await joinWaitlist(prisma, "lea@test.fr", "v1");
    await joinWaitlist(prisma, "lea@test.fr", "v2");
    expect(await listWaitlist(prisma)).toMatchObject([
      { email: "lea@test.fr", consentVersion: "v2" },
    ]);
    expect(await leaveWaitlist(prisma, " Lea@Test.fr ")).toBe(true);
    expect(await leaveWaitlist(prisma, "lea@test.fr")).toBe(false);
  });

  it("garde la première provenance, et compte par source", async () => {
    await joinWaitlist(prisma, "lea@test.fr", "v1", "tiktok");
    await joinWaitlist(prisma, "lea@test.fr", "v1", "instagram");
    await joinWaitlist(prisma, "tom@test.fr", "v1", "tiktok");
    await joinWaitlist(prisma, "zoe@test.fr", "v1");
    const { sources } = await siteOverview(prisma);
    const entriesFrom = (name: string | null) =>
      sources.find(({ source }) => source === name)?.entries;
    expect(entriesFrom("tiktok")).toBe(2);
    expect(entriesFrom(null)).toBe(1);
    expect(entriesFrom("instagram")).toBeUndefined();
    await expect(
      joinWaitlist(prisma, "max@test.fr", "v1", "<b>"),
    ).rejects.toThrow();
  });

  it("refuse en base une adresse en majuscules", async () => {
    await expect(joinWaitlist(prisma, "Lea@test.fr", "v1")).rejects.toThrow();
  });
});

describe("demandes", () => {
  it("montre d'abord celles à traiter, la plus ancienne en tête", async () => {
    await saveRequest(prisma, PARTNER);
    await saveRequest(prisma, {
      ...PARTNER,
      kind: "club",
      organisation: "Club",
      role: "Présidente",
      topic: "logo",
    });
    const before = await siteOverview(prisma);
    expect(before.pending).toBe(2);
    const [first, second] = before.requests;
    expect(first?.organisation).toBe("Marque");

    await setRequestHandled(prisma, first!.id, new Date());
    const after = await siteOverview(prisma);
    expect(after.pending).toBe(1);
    expect(after.requests.map(({ id }) => id)).toEqual([second!.id, first!.id]);

    await setRequestHandled(prisma, first!.id, null);
    expect((await siteOverview(prisma)).pending).toBe(2);
    await deleteRequest(prisma, first!.id);
    expect((await siteOverview(prisma)).requests).toHaveLength(1);
  });

  it("accepte en base tout ce que le formulaire accepte, pas plus", async () => {
    const longest = {
      kind: "partner",
      organisation: "é".repeat(MAX_FIELD_LENGTH),
      name: "é".repeat(MAX_FIELD_LENGTH),
      email: `${"a".repeat(MAX_EMAIL_LENGTH - 8)}@test.fr`,
      message: "é".repeat(MAX_MESSAGE_LENGTH),
    } as const;
    await expect(saveRequest(prisma, longest)).resolves.toBeUndefined();
    await expect(
      saveRequest(prisma, { ...longest, message: `${longest.message}é` }),
    ).rejects.toThrow();
  });

  it("refuse en base un sujet inconnu", async () => {
    await expect(
      saveRequest(prisma, { ...PARTNER, topic: "autre" }),
    ).rejects.toThrow();
  });
});

it("efface au bout de douze mois, pas avant", async () => {
  const now = new Date("2027-12-28T10:00:00Z");
  const old = new Date("2026-12-28T09:00:00Z");
  const recent = new Date("2026-12-28T11:00:00Z");
  await prisma.waitlistEntry.createMany({
    data: [
      { email: "vieux@test.fr", consentVersion: "v1", createdAt: old },
      { email: "neuf@test.fr", consentVersion: "v1", createdAt: recent },
    ],
  });
  await prisma.siteRequest.create({ data: { ...PARTNER, createdAt: old } });
  const key = `site:${Math.random()}`;
  await prisma.rateLimit.create({ data: { key, windowStart: old } });
  expect(await purgeSiteForms(prisma, now)).toBe(2);
  expect(await prisma.rateLimit.count({ where: { key } })).toBe(0);
  expect(await listWaitlist(prisma)).toMatchObject([{ email: "neuf@test.fr" }]);
});
