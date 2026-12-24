import { createAuthUser, createTestPrisma, seedClubs } from "@/test/db";
import { toDayKey } from "@/lib/dates";
import { postgresPlayerRepository } from "./player-repository";
import { ensurePlayerRow } from "./prisma-store";

const prisma = createTestPrisma();
beforeAll(() => seedClubs(prisma));
afterAll(() => prisma.$disconnect());

describe("booster régional en base", () => {
  it("dépense 150 lingots, consigne l'ouverture et compte la dépense", async () => {
    const playerId = await createAuthUser(prisma);
    await ensurePlayerRow(prisma, playerId);
    await prisma.player.update({
      where: { id: playerId },
      data: { ingots: 200 },
    });
    const day = toDayKey(new Date());
    const spentBefore =
      (await prisma.ingotFlow.findUnique({ where: { day } }))?.spent ?? 0;

    const opening = await postgresPlayerRepository(
      prisma,
      playerId,
    ).openRegionalBooster("occ");
    expect(opening.player.ingots).toBe(50);
    expect(
      await prisma.boosterOpening.count({
        where: { playerId, source: "regional" },
      }),
    ).toBe(1);
    const spentAfter =
      (await prisma.ingotFlow.findUnique({ where: { day } }))?.spent ?? 0;
    expect(spentAfter - spentBefore).toBe(150);
  });
});
