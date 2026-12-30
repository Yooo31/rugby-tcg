import { createTestPrisma } from "@/test/db";
import { adminData, siteData, siteEmailData } from ".";
import {
  campaignOverview,
  canAcknowledge,
  claimConfirmation,
  claimRequestAlerts,
  claimSend,
  confirmWaitlist,
  DAILY_CAMPAIGN_EMAILS,
  DAILY_CONFIRMATIONS,
  firstLaunch,
  launchCampaign,
  leaveWaitlistByToken,
  nextRecipients,
  releaseConfirmation,
  releaseRequestAlerts,
  removeBlocked,
  settleSend,
  unsentConfirmations,
  waitlistEmailBudget,
} from "./site-emails";
import { joinWaitlist, purgeSiteForms, saveRequest } from "./site-forms";

const prisma = createTestPrisma();
const NOW = new Date("2027-01-10T10:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const after = (days: number) => new Date(NOW.getTime() + days * DAY_MS);

const entry = (email: string) =>
  prisma.waitlistEntry.findUnique({ where: { email } });

async function confirmed(email: string, at = NOW): Promise<string> {
  const { token } = await prisma.waitlistEntry.create({
    data: { email, consentVersion: "v1", confirmedAt: at },
  });
  return token;
}

beforeEach(async () => {
  await prisma.campaign.deleteMany();
  await prisma.waitlistEntry.deleteMany();
  await prisma.siteRequest.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe("double accord", () => {
  it("n'envoie qu'un lien par jour, et réessaie après une panne", async () => {
    await joinWaitlist(prisma, "lea@test.fr", "v1");
    expect(await unsentConfirmations(prisma, 10)).toHaveLength(1);
    expect(await claimConfirmation(prisma, "lea@test.fr", NOW)).not.toBeNull();
    expect(await claimConfirmation(prisma, "lea@test.fr", NOW)).toBeNull();
    expect(await unsentConfirmations(prisma, 10)).toEqual([]);
    expect(
      await claimConfirmation(prisma, "lea@test.fr", after(1.01)),
    ).not.toBeNull();
    await releaseConfirmation(prisma, "lea@test.fr", false);
    expect(await unsentConfirmations(prisma, 10)).toHaveLength(1);
  });

  it("ne harcèle personne : trois liens au plus, puis l'oubli", async () => {
    await joinWaitlist(prisma, "lea@test.fr", "v1");
    for (const day of [0, 2, 4])
      expect(
        await claimConfirmation(prisma, "lea@test.fr", after(day)),
      ).not.toBeNull();
    expect(await claimConfirmation(prisma, "lea@test.fr", after(6))).toBeNull();
    // Dernier essai sans réponse du service : ni renvoyé, ni gardé pour toujours.
    await releaseConfirmation(prisma, "lea@test.fr", true);
    expect(await unsentConfirmations(prisma, 10)).toEqual([]);
    await prisma.waitlistEntry.updateMany({ data: { createdAt: NOW } });
    await purgeSiteForms(prisma, after(31));
    expect(await entry("lea@test.fr")).toBeNull();
  });

  it("confirme pendant sept jours ; un second clic ne gêne pas", async () => {
    await joinWaitlist(prisma, "lea@test.fr", "v1");
    const token = (await claimConfirmation(prisma, "lea@test.fr", NOW))!;
    expect(await confirmWaitlist(prisma, token, after(7.01))).toBe(false);
    expect(await confirmWaitlist(prisma, token, after(6.9))).toBe(true);
    expect(await confirmWaitlist(prisma, token, after(30))).toBe(true);
    expect(await confirmWaitlist(prisma, crypto.randomUUID(), NOW)).toBe(false);
  });

  it("protège une adresse confirmée d'une nouvelle saisie", async () => {
    await confirmed("lea@test.fr");
    const before = await entry("lea@test.fr");
    await joinWaitlist(prisma, "lea@test.fr", "v2", "pirate");
    expect(await entry("lea@test.fr")).toEqual(before);
    expect(await claimConfirmation(prisma, "lea@test.fr", NOW)).toBeNull();
  });

  it("efface après trente jours une adresse jamais confirmée", async () => {
    await joinWaitlist(prisma, "jamais@test.fr", "v1");
    await claimConfirmation(prisma, "jamais@test.fr", NOW);
    await joinWaitlist(prisma, "attend@test.fr", "v1");
    await confirmed("oui@test.fr");
    await prisma.waitlistEntry.updateMany({ data: { createdAt: NOW } });
    await purgeSiteForms(prisma, after(29));
    expect(await prisma.waitlistEntry.count()).toBe(3);
    await purgeSiteForms(prisma, after(31));
    // Celle à qui rien n'est encore parti n'a pas pu répondre : gardée.
    expect(await entry("jamais@test.fr")).toBeNull();
    expect(await prisma.waitlistEntry.count()).toBe(2);
  });
});

describe("demandes", () => {
  const request = {
    kind: "partner",
    organisation: "Marque",
    name: "Paul",
    email: "paul@marque.fr",
    message: "Bonjour",
  } as const;

  it("signale chaque demande une fois, et la rend si l'alerte échoue", async () => {
    await saveRequest(prisma, request);
    const [claimed] = await claimRequestAlerts(prisma, NOW);
    expect(await claimRequestAlerts(prisma, NOW)).toEqual([]);
    await releaseRequestAlerts(prisma, [claimed!.id]);
    expect(await claimRequestAlerts(prisma, NOW)).toHaveLength(1);
  });

  it("regroupe les demandes pendant dix minutes, quinze alertes par jour", async () => {
    const minutes = (count: number) => new Date(NOW.getTime() + count * 60_000);
    await saveRequest(prisma, request);
    expect(await claimRequestAlerts(prisma, NOW)).toHaveLength(1);
    await saveRequest(prisma, request);
    await saveRequest(prisma, request);
    expect(await claimRequestAlerts(prisma, minutes(9))).toEqual([]);
    expect(await claimRequestAlerts(prisma, minutes(10))).toHaveLength(2);
    for (let alert = 2; alert < 15; alert += 1) {
      await saveRequest(prisma, request);
      expect(
        await claimRequestAlerts(prisma, minutes(alert * 10)),
      ).toHaveLength(1);
    }
    await saveRequest(prisma, request);
    expect(await claimRequestAlerts(prisma, minutes(200))).toEqual([]);
    expect(await claimRequestAlerts(prisma, after(2))).toHaveLength(1);
  });

  it("n'accuse réception qu'une fois par adresse et par jour", async () => {
    await saveRequest(prisma, request);
    expect(await canAcknowledge(prisma, request.email, new Date())).toBe(true);
    await saveRequest(prisma, request);
    expect(await canAcknowledge(prisma, request.email, new Date())).toBe(false);
    await prisma.siteRequest.createMany({
      data: Array.from({ length: 30 }, () => ({ ...request, email: "a@b.fr" })),
    });
    await saveRequest(prisma, { ...request, email: "neuf@test.fr" });
    expect(await canAcknowledge(prisma, "neuf@test.fr", new Date())).toBe(
      false,
    );
  });
});

describe("e-mails lancés", () => {
  it("touche chaque adresse confirmée une fois, même relancé", async () => {
    expect(await firstLaunch(prisma)).toBeNull();
    await confirmed("a@test.fr");
    await confirmed("b@test.fr");
    await joinWaitlist(prisma, "pas-confirmee@test.fr", "v1");
    expect(await launchCampaign(prisma, "release", NOW)).toBe(true);
    expect(await launchCampaign(prisma, "release", NOW)).toBe(false);
    expect(await firstLaunch(prisma)).toEqual(NOW);

    // Deux passages en même temps se partagent la liste sans doublon.
    const claims = await Promise.all(
      [1, 2].flatMap(() =>
        ["a@test.fr", "b@test.fr", "pas-confirmee@test.fr"].map((email) =>
          claimSend(prisma, "release", email, NOW),
        ),
      ),
    );
    expect(claims.filter(Boolean)).toHaveLength(2);

    await settleSend(prisma, "release", "a@test.fr", "sent");
    await settleSend(prisma, "release", "b@test.fr", null);
    expect(await nextRecipients(prisma, 10, NOW)).toMatchObject([
      { kind: "release", email: "b@test.fr" },
    ]);
    expect(await campaignOverview(prisma)).toMatchObject({
      confirmed: 2,
      launched: [{ sent: 1, refused: 0, unanswered: 0, remaining: 1 }],
    });
  });

  it("n'annonce pas la date à qui s'inscrit après, mais bien la sortie", async () => {
    await confirmed("avant@test.fr");
    await launchCampaign(prisma, "date", NOW);
    await confirmed("apres@test.fr", after(1));
    expect(
      (await nextRecipients(prisma, 10, NOW)).map(({ email }) => email),
    ).toEqual(["avant@test.fr"]);
    // Le jeu est sorti : plus personne ne reçoit l'annonce de sa date.
    const released = new Date("2027-02-01T00:00:00+01:00");
    expect(await nextRecipients(prisma, 10, released)).toEqual([]);
    await launchCampaign(prisma, "release", released);
    const next = await nextRecipients(prisma, 10, released);
    expect(next.map(({ kind }) => kind)).toEqual(["release", "release"]);
  });

  it("oublie tout d'une personne désinscrite ou bloquée", async () => {
    const token = await confirmed("a@test.fr");
    await confirmed("mort@test.fr");
    await launchCampaign(prisma, "release", NOW);
    await claimSend(prisma, "release", "a@test.fr", NOW);
    await leaveWaitlistByToken(prisma, token);
    expect(await prisma.campaignSend.count()).toBe(0);
    await removeBlocked(prisma, []);
    expect(await prisma.waitlistEntry.count()).toBe(1);
    await removeBlocked(prisma, ["mort@test.fr"]);
    expect(await prisma.waitlistEntry.count()).toBe(0);
  });

  it("compte à part les confirmations et les envois lancés", async () => {
    await confirmed("a@test.fr");
    await joinWaitlist(prisma, "b@test.fr", "v1");
    await claimConfirmation(prisma, "b@test.fr", NOW);
    await launchCampaign(prisma, "release", NOW);
    await claimSend(prisma, "release", "a@test.fr", NOW);
    expect(await waitlistEmailBudget(prisma, NOW)).toEqual({
      confirmations: DAILY_CONFIRMATIONS - 1,
      campaigns: DAILY_CAMPAIGN_EMAILS - 1,
    });
    expect(await waitlistEmailBudget(prisma, after(1.01))).toEqual({
      confirmations: DAILY_CONFIRMATIONS,
      campaigns: DAILY_CAMPAIGN_EMAILS,
    });
  });
});

it("mène un visiteur du formulaire à l'e-mail de sortie", async () => {
  const email = "lea@test.fr";
  await siteData.joinWaitlist(email, "v1", null);
  expect(await siteEmailData.unsentConfirmations(5)).toEqual([{ email }]);
  await siteEmailData.claimConfirmation(email);
  await siteEmailData.releaseConfirmation(email, false);
  const token = (await siteEmailData.claimConfirmation(email))!;
  expect(await siteEmailData.confirm(token)).toBe(true);

  await adminData.launchCampaign("release");
  expect(await siteEmailData.firstLaunch()).not.toBeNull();
  expect(await siteEmailData.nextRecipients(5)).toHaveLength(1);
  expect(await siteEmailData.claimSend("release", email)).toBe(true);
  await siteEmailData.settleSend("release", email, "sent");
  expect(await siteEmailData.nextRecipients(5)).toEqual([]);
  expect(await siteEmailData.budget()).toEqual({
    confirmations: DAILY_CONFIRMATIONS - 1,
    campaigns: DAILY_CAMPAIGN_EMAILS - 1,
  });
  expect((await adminData.campaignOverview()).confirmed).toBe(1);

  await siteEmailData.removeBlocked(["autre@test.fr"]);
  await siteEmailData.leave(token);
  expect((await adminData.campaignOverview()).confirmed).toBe(0);
  const alerts = await siteEmailData.claimRequestAlerts();
  await siteEmailData.releaseRequestAlerts(alerts.map(({ id }) => id));
  expect(await siteEmailData.canAcknowledge(email)).toBe(false);
});
