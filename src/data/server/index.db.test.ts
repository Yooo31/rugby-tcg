import { randomUUID } from "node:crypto";
import { BOOSTER_SIZE } from "@/domain";
import { prisma as appPrisma } from "@/lib/db";
import { createAuthUser, createTestPrisma, seedClubs } from "@/test/db";
import { CLUB_CATALOG } from "../catalog";
import {
  accountData,
  adminData,
  catalogClub,
  createServerLeaderboard,
  createServerPlayerRepository,
  createServerRateLimiter,
  ensurePlayer,
  isUsernameAvailable,
  notificationData,
  ownsCard,
  paymentData,
  referralData,
} from "./index";

// Façade de `@/data/server` : le client de l'application, l'heure du serveur
// et le catalogue versionné branchés sur les fonctions de chaque module.

const prisma = createTestPrisma();
beforeAll(() => seedClubs(prisma));
afterAll(async () => {
  await prisma.$disconnect();
  await appPrisma.$disconnect();
});

/** Pseudo libre, unique d'un test à l'autre (20 caractères au plus). */
const freshName = (prefix: string) => `${prefix}_${randomUUID().slice(0, 8)}`;

const playerRow = (id: string) =>
  prisma.player.findUniqueOrThrow({ where: { id } });

describe("création du joueur", () => {
  it("crée le joueur une fois, avec le pseudo choisi à l'inscription", async () => {
    const id = await createAuthUser(prisma);
    const username = freshName("Ovalie");
    await ensurePlayer(id, { username });
    expect((await playerRow(id)).username).toBe(username);

    // Revenir ne change rien : ni nouvelle ligne, ni nouveau pseudo.
    await ensurePlayer(id, { username: freshName("Autre") });
    expect((await playerRow(id)).username).toBe(username);
    expect(await prisma.player.count({ where: { id } })).toBe(1);
  });

  it("laisse choisir plus tard un pseudo invalide ou déjà pris", async () => {
    const taken = freshName("Pris");
    await ensurePlayer(await createAuthUser(prisma), { username: taken });

    const id = await createAuthUser(prisma);
    await ensurePlayer(id, { username: taken.toUpperCase() });
    expect((await playerRow(id)).username).toBeNull();

    const other = await createAuthUser(prisma);
    await ensurePlayer(other, { username: "x" });
    expect((await playerRow(other)).username).toBeNull();
  });

  it("applique le parrainage seulement à la création du joueur", async () => {
    const referrer = await createAuthUser(prisma);
    await ensurePlayer(referrer);
    const { code } = await referralData.summary(referrer);
    expect(await referralData.codeExists(code)).toBe(true);

    const referee = await createAuthUser(prisma);
    await ensurePlayer(referee, { referralCode: code });
    const row = await playerRow(referee);
    expect(row.referredBy).toBe(referrer);
    expect(row.bonusBoosters).toBe(1);

    // Un joueur déjà inscrit ne peut pas se faire parrainer après coup.
    const late = await createAuthUser(prisma);
    await ensurePlayer(late, { source: "TikTok" });
    await ensurePlayer(late, { source: "instagram" });
    expect(
      await prisma.player.findUnique({
        where: { id: late },
        select: { source: true },
      }),
    ).toEqual({ source: "tiktok" });
    await ensurePlayer(late, { referralCode: code });
    expect((await playerRow(late)).referredBy).toBeNull();
    expect((await referralData.summary(referrer)).referred).toBe(1);
  });
});

describe("pseudo et cartes", () => {
  it("dit si un pseudo est libre, sans tenir compte de la casse", async () => {
    const username = freshName("Libre");
    expect(await isUsernameAvailable(username)).toBe(true);
    await ensurePlayer(await createAuthUser(prisma), { username });
    expect(await isUsernameAvailable(username.toLowerCase())).toBe(false);
  });

  it("vérifie qu'un joueur possède une carte avant de la partager", async () => {
    const id = await createAuthUser(prisma);
    await ensurePlayer(id);
    const club = CLUB_CATALOG[0];
    await prisma.ownedCard.create({
      data: { playerId: id, clubId: club.id, rarity: "epic" },
    });
    expect(await ownsCard(id, club.id, "epic")).toBe(true);
    expect(await ownsCard(id, club.id, "legendary")).toBe(false);
  });

  it("retrouve un club du catalogue, ou rien", () => {
    expect(catalogClub(CLUB_CATALOG[0].id)).toBe(CLUB_CATALOG[0]);
    expect(catalogClub("club-inconnu")).toBeNull();
  });
});

describe("dépôts du serveur", () => {
  it("ouvre un booster du catalogue pour le joueur, en base", async () => {
    const id = await createAuthUser(prisma);
    await ensurePlayer(id);
    const { cards } = await createServerPlayerRepository(id).openBooster();
    expect(cards).toHaveLength(BOOSTER_SIZE);
    for (const card of cards) expect(catalogClub(card.clubId)).not.toBeNull();
    expect(await prisma.boosterOpening.count({ where: { playerId: id } })).toBe(
      1,
    );
  });

  it("partage la limite de débit en base", async () => {
    const limiter = createServerRateLimiter({ limit: 2, windowMs: 60_000 });
    const key = `test:${randomUUID()}`;
    expect(await limiter.take(key)).toBe(true);
    expect(await limiter.take(key)).toBe(true);
    // Une autre instance du serveur voit le même compteur.
    const elsewhere = createServerRateLimiter({ limit: 2, windowMs: 60_000 });
    expect(await elsewhere.take(key)).toBe(false);
  });

  it("classe le joueur de la session", async () => {
    const id = await createAuthUser(prisma);
    await ensurePlayer(id, { username: freshName("Classe") });
    await createServerPlayerRepository(id).openBooster();
    const board = await createServerLeaderboard(id).get(null);
    expect(board.me?.clubs).toBe(BOOSTER_SIZE);
  });
});

describe("paiements, compte et administration", () => {
  it("crédite un paiement une fois, puis le retire au remboursement", async () => {
    const id = await createAuthUser(prisma);
    await ensurePlayer(id);
    const reference = `cs_test_${randomUUID()}`;
    const product = { kind: "ingots", id: "bag" } as const;
    expect(await paymentData.credit(id, product, reference, 599)).toBe(
      "credited",
    );
    expect(await paymentData.credit(id, product, reference, 599)).toBe(
      "replayed",
    );
    const credited = (await playerRow(id)).ingots;
    expect(credited).toBeGreaterThan(0);

    expect(await paymentData.revoke(reference)).toBe("ingots");
    expect((await playerRow(id)).ingots).toBe(0);
  });

  it("exporte puis supprime le compte de la session", async () => {
    const id = await createAuthUser(prisma);
    await ensurePlayer(id);
    expect(await accountData.export(id)).toMatchObject({
      player: expect.objectContaining({ id }),
    });
    await accountData.delete(id);
    expect(await prisma.player.count({ where: { id } })).toBe(0);
  });

  it("présente le revenu du mois en cours puis du précédent, heure de Paris", async () => {
    const { months } = await adminData.revenueData();
    const now = new Date();
    const thisMonth = now
      .toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" })
      .slice(0, 7);
    expect(months.map(({ key }) => key)[0]).toBe(thisMonth);
    expect(months).toHaveLength(2);
    expect(months[1].key < thisMonth).toBe(true);
  });

  it("mène les gestes de l'admin à l'heure du serveur", async () => {
    const id = await createAuthUser(prisma, `${freshName("fiche")}@club.fr`);
    const username = freshName("Fiche");
    await ensurePlayer(id, { username });
    const admin = "admin@club.fr";

    expect(
      (await adminData.searchPlayers(username)).map((found) => found.id),
    ).toEqual([id]);
    await adminData.adjustPlayer(
      id,
      { ingotsDelta: 50, boostersDelta: 0, reason: "Geste commercial" },
      admin,
    );
    const before = Date.now();
    await adminData.grantVip(id, admin);
    const detail = await adminData.getPlayerDetail(id);
    expect(detail?.snapshot.ingots).toBe(50);
    expect(detail?.adjustments).toHaveLength(1);
    const [vip] = await prisma.vipMembership.findMany({
      where: { playerId: id },
    });
    expect(vip.startsAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(vip.startsAt.getTime()).toBeLessThanOrEqual(Date.now());

    await adminData.resetUsername(id);
    expect((await playerRow(id)).username).toBeNull();
    // Inactif depuis deux ans ? Non : il vient d'arriver, il reste.
    await accountData.deleteInactive();
    expect(await prisma.player.count({ where: { id } })).toBe(1);
  });

  it("arrête tout de suite un cadeau ou une saison à venir : ils disparaissent", async () => {
    // Loin dans le futur : rien ne gêne les autres fichiers de tests.
    const start = Date.UTC(2035, 0, 1);
    const end = Date.UTC(2035, 0, 8);
    const title = freshName("Cadeau");
    await adminData.createGiveaway(
      { title, ingots: 0, boosters: 1, startsAt: start, endsAt: end },
      "admin@club.fr",
    );
    const giveaway = (await adminData.listGiveaways()).find(
      (entry) => entry.giveaway.title === title,
    );
    if (!giveaway) throw new Error("Cadeau introuvable.");
    await adminData.endGiveaway(giveaway.giveaway.id);
    expect(
      (await adminData.listGiveaways()).some(
        (entry) => entry.giveaway.title === title,
      ),
    ).toBe(false);

    const seasonTitle = freshName("Saison");
    await adminData.createSeason(
      { title: seasonTitle, startsAt: start, endsAt: end },
      "admin@club.fr",
    );
    const season = (await adminData.listSeasons()).find(
      (entry) => entry.season.title === seasonTitle,
    );
    if (!season) throw new Error("Saison introuvable.");
    await adminData.endSeason(season.season.id);
    expect(
      (await adminData.listSeasons()).some(
        (entry) => entry.season.title === seasonTitle,
      ),
    ).toBe(false);
  });

  it("voit le catalogue complet en base, et l'activité des joueurs", async () => {
    const status = await adminData.catalogStatus();
    expect(status.missing).toEqual([]);
    expect(status.catalog).toBe(CLUB_CATALOG.length);
    const stats = await adminData.gameStats();
    expect(stats.players).toBeGreaterThan(0);
    expect((await adminData.activityData()).players.length).toBe(
      await prisma.player.count(),
    );
  });

  it("abonne puis désabonne l'appareil du joueur", async () => {
    const id = await createAuthUser(prisma);
    await ensurePlayer(id);
    const endpoint = `https://push.test/${randomUUID()}`;
    await notificationData.subscribe(id, {
      endpoint,
      p256dh: "cle",
      auth: "secret",
    });
    expect(
      await prisma.pushSubscription.count({ where: { playerId: id } }),
    ).toBe(1);
    await notificationData.unsubscribe(id, endpoint);
    expect(
      await prisma.pushSubscription.count({ where: { playerId: id } }),
    ).toBe(0);
  });

  it("n'envoie aucune notification sans clés VAPID", async () => {
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    expect(await notificationData.sendDue()).toBeNull();
    vi.unstubAllEnvs();
  });
});
