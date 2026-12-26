import { NegativeBalanceError } from "@/domain";
import { createAuthUser, createTestPrisma, seedClubs } from "@/test/db";
import { CLUB_CATALOG } from "../catalog";
import {
  activityData,
  adjustPlayer,
  catalogStatus,
  createGiveaway,
  endGiveaway,
  gameStats,
  getPlayerDetail,
  listGiveaways,
  resetUsername,
  searchPlayers,
} from "./admin";
import { ensurePlayerRow } from "./prisma-store";

const prisma = createTestPrisma();

beforeAll(() => seedClubs(prisma));
afterAll(() => prisma.$disconnect());

async function player(username: string, email: string) {
  const id = await createAuthUser(prisma, email);
  await ensurePlayerRow(prisma, id);
  await prisma.player.update({ where: { id }, data: { username } });
  return id;
}

describe("administration", () => {
  it("cherche par pseudo ou e-mail, sans jokers SQL", async () => {
    const stamp = Date.now();
    const id = await player(
      `Ailier${stamp % 10000}`,
      `ailier-${stamp}@club.fr`,
    );

    expect(
      (await searchPlayers(prisma, `ailier-${stamp}`)).map((r) => r.id),
    ).toEqual([id]);
    expect((await searchPlayers(prisma, `AILIER${stamp % 10000}`))[0]?.id).toBe(
      id,
    );
    expect(await searchPlayers(prisma, "%_%introuvable")).toEqual([]);
  });

  it("corrige un joueur, garde la trace et refuse un solde négatif", async () => {
    const id = await player(
      `Talon${Date.now() % 10000}`,
      `talon-${Date.now()}@club.fr`,
    );
    await adjustPlayer(
      prisma,
      id,
      { ingotsDelta: 200, boostersDelta: 2, reason: "Geste commercial" },
      "admin@club.fr",
    );
    await expect(
      adjustPlayer(
        prisma,
        id,
        { ingotsDelta: -500, boostersDelta: 0, reason: "Erreur" },
        "admin@club.fr",
      ),
    ).rejects.toBeInstanceOf(NegativeBalanceError);

    const detail = await getPlayerDetail(prisma, id);
    expect(detail?.snapshot).toMatchObject({
      ingots: 200,
      boosters: { bonus: 2 },
    });
    expect(detail?.adjustments).toMatchObject([
      {
        adminEmail: "admin@club.fr",
        ingotsDelta: 200,
        reason: "Geste commercial",
      },
    ]);
  });

  it("réinitialise un pseudo", async () => {
    const id = await player(
      `Ouvreur${Date.now() % 10000}`,
      `ouvreur-${Date.now()}@club.fr`,
    );
    await resetUsername(prisma, id);
    expect((await getPlayerDetail(prisma, id))?.snapshot.username).toBeNull();
  });

  it("ne trouve pas un joueur inconnu", async () => {
    expect(
      await getPlayerDetail(prisma, "00000000-0000-0000-0000-000000000000"),
    ).toBeNull();
  });

  it("compte joueurs, ouvertures et raretés tirées", async () => {
    const id = await player(
      `Centre${Date.now() % 10000}`,
      `centre-${Date.now()}@club.fr`,
    );
    await prisma.boosterOpening.create({
      data: {
        playerId: id,
        source: "free",
        cards: [
          { clubId: CLUB_CATALOG[0].id, rarity: "legendary" },
          { clubId: CLUB_CATALOG[1].id, rarity: "common" },
        ],
      },
    });
    const stats = await gameStats(prisma, new Date());
    expect(stats.players).toBeGreaterThan(0);
    expect(stats.openings24h).toBeGreaterThan(0);
    expect(stats.activePlayers24h).toBeGreaterThan(0);
    expect(stats.drawnByRarity.legendary).toBeGreaterThan(0);
  });

  it("compare le catalogue à la base", async () => {
    const status = await catalogStatus(prisma);
    expect(status.missing).toEqual([]);
    expect(status.database).toBeGreaterThanOrEqual(status.catalog);

    await prisma.club.update({
      where: { id: CLUB_CATALOG[0].id },
      data: { name: "Nom périmé" },
    });
    expect((await catalogStatus(prisma)).outdated).toEqual([
      CLUB_CATALOG[0].id,
    ]);
    await prisma.club.update({
      where: { id: CLUB_CATALOG[0].id },
      data: { name: CLUB_CATALOG[0].name },
    });
  });

  it("crée, liste et arrête des cadeaux", async () => {
    const now = new Date("2026-10-23T12:00:00Z");
    const base = { title: "Booster offert", ingots: 0, boosters: 1 };
    await createGiveaway(
      prisma,
      {
        ...base,
        startsAt: Date.UTC(2026, 9, 22, 22),
        endsAt: Date.UTC(2026, 9, 23, 22),
      },
      "admin@club.fr",
    );
    await createGiveaway(
      prisma,
      {
        ...base,
        title: "À venir",
        startsAt: Date.UTC(2026, 10, 1),
        endsAt: Date.UTC(2026, 10, 2),
      },
      "admin@club.fr",
    );
    const listed = await listGiveaways(prisma);
    const current = listed.find((g) => g.giveaway.title === "Booster offert");
    const upcoming = listed.find((g) => g.giveaway.title === "À venir");
    if (!current || !upcoming) throw new Error("Cadeaux introuvables.");
    expect(current).toMatchObject({ claims: 0, createdBy: "admin@club.fr" });

    await endGiveaway(prisma, current.giveaway.id, now);
    await endGiveaway(prisma, upcoming.giveaway.id, now);
    const after = await listGiveaways(prisma);
    expect(
      after.find((g) => g.giveaway.id === current.giveaway.id)?.giveaway.endsAt,
    ).toBe(now.getTime());
    expect(after.some((g) => g.giveaway.id === upcoming.giveaway.id)).toBe(
      false,
    );

    // Un cadeau déjà fini ne se rallonge ni ne se raccourcit.
    await endGiveaway(prisma, current.giveaway.id, new Date("2026-11-01"));
    expect(
      (await listGiveaways(prisma)).find(
        (g) => g.giveaway.id === current.giveaway.id,
      )?.giveaway.endsAt,
    ).toBe(now.getTime());
  });

  it("rassemble l'activité par joueur et par jour, à l'heure de Paris", async () => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    // 23 h 30 UTC : déjà le lendemain à Paris.
    const lateEvening = new Date(Date.now() - 3 * DAY_MS);
    lateEvening.setUTCHours(23, 30, 0, 0);
    const parisDay = (instant: Date) =>
      instant.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
    const late = parisDay(lateEvening);
    const dailyOf = async (day: string) =>
      (await activityData(prisma)).daily.find((entry) => entry.day === day) ?? {
        players: 0,
        openings: 0,
      };
    const before = await dailyOf(late);

    const id = await player("assidu", `assidu-${Date.now()}@club.fr`);
    const open = (openedAt: Date) =>
      prisma.boosterOpening.create({
        data: { playerId: id, source: "free", cards: [], openedAt },
      });
    await open(lateEvening);
    await open(new Date(lateEvening.getTime() + 10 * 60 * 1000));
    // Hors de la fenêtre de 60 jours : ne compte plus.
    await open(new Date(Date.now() - 90 * DAY_MS));

    const data = await activityData(prisma);
    const mine = data.players.find((entry) => entry.id === id);
    expect(mine?.signupDay).toBe(parisDay(new Date()));
    expect([...(mine?.activeDays ?? [])]).toEqual([late]);
    // Deux ouvertures le même jour : un joueur actif de plus, deux ouvertures.
    const after = await dailyOf(late);
    expect(after.players - before.players).toBe(1);
    expect(after.openings - before.openings).toBe(2);
  });
});
