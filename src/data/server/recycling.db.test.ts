import { NotEnoughDuplicatesError } from "@/domain";
import { createAuthUser, createTestPrisma, seedClubs } from "@/test/db";
import { CLUB_CATALOG } from "../catalog";
import { postgresPlayerRepository } from "./player-repository";
import { ensurePlayerRow } from "./prisma-store";

const prisma = createTestPrisma();
beforeAll(() => seedClubs(prisma));
afterAll(() => prisma.$disconnect());

const [FIRST_CLUB, SECOND_CLUB] = CLUB_CATALOG;

/** Joueur qui possède `common` communes d'un club et `rare` rares d'un autre. */
async function playerWith(cards: {
  readonly common: number;
  readonly rare: number;
}) {
  const playerId = await createAuthUser(prisma);
  await ensurePlayerRow(prisma, playerId);
  await prisma.ownedCard.createMany({
    data: [
      {
        playerId,
        clubId: FIRST_CLUB.id,
        rarity: "common",
        count: cards.common,
        firstObtainedAt: new Date("2026-10-01T10:00:00Z"),
      },
      {
        playerId,
        clubId: SECOND_CLUB.id,
        rarity: "rare",
        count: cards.rare,
        firstObtainedAt: new Date("2026-10-02T10:00:00Z"),
      },
    ],
  });
  return { playerId, repository: postgresPlayerRepository(prisma, playerId) };
}

/** Exemplaires en base, par rareté. */
async function storedCounts(playerId: string) {
  const rows = await prisma.ownedCard.findMany({ where: { playerId } });
  return Object.fromEntries(rows.map(({ rarity, count }) => [rarity, count]));
}

const storedPlayer = (playerId: string) =>
  prisma.player.findUniqueOrThrow({ where: { id: playerId } });

describe("recyclage des doublons en base", () => {
  it("écrit la baisse des exemplaires et le booster, sans ouverture consignée", async () => {
    const { playerId, repository } = await playerWith({ common: 16, rare: 10 });
    const after = await repository.recycleDuplicates();

    expect(await storedCounts(playerId)).toEqual({ common: 1, rare: 5 });
    expect(await storedPlayer(playerId)).toMatchObject({
      ingots: 0,
      bonusBoosters: 1,
    });
    expect((await repository.get()).collection).toEqual(after.collection);
    expect(await prisma.boosterOpening.count({ where: { playerId } })).toBe(0);
  });

  it("n'échange pas deux fois les mêmes doublons en deux clics simultanés", async () => {
    // 28 doublons : assez pour un échange, pas pour deux.
    const { playerId, repository } = await playerWith({ common: 20, rare: 10 });
    const results = await Promise.allSettled([
      repository.recycleDuplicates(),
      repository.recycleDuplicates(),
    ]);

    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(
      1,
    );
    const refused = results.find((result) => result.status === "rejected");
    expect(refused?.reason).toBeInstanceOf(NotEnoughDuplicatesError);
    expect(await storedCounts(playerId)).toEqual({ common: 1, rare: 9 });
    expect((await storedPlayer(playerId)).bonusBoosters).toBe(1);
  });

  it("retire 40 doublons différents quand deux échanges simultanés sont possibles", async () => {
    const { playerId, repository } = await playerWith({ common: 31, rare: 13 });
    await Promise.all([
      repository.recycleDuplicates(),
      repository.recycleDuplicates(),
    ]);
    expect(await storedCounts(playerId)).toEqual({ common: 1, rare: 3 });
    expect((await storedPlayer(playerId)).bonusBoosters).toBe(2);
  });
});
