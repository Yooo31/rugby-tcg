import { createAuthUser, createTestPrisma } from "@/test/db";
import { postgresPlayerRepository } from "./player-repository";
import { ensurePlayerRow } from "./prisma-store";
import { creditPurchase, revokePurchase } from "./purchases";

const prisma = createTestPrisma();
afterAll(() => prisma.$disconnect());

async function newPlayer(): Promise<string> {
  const playerId = await createAuthUser(prisma);
  await ensurePlayerRow(prisma, playerId);
  return playerId;
}

const ingotsOf = async (playerId: string) =>
  (await prisma.player.findUniqueOrThrow({ where: { id: playerId } })).ingots;

describe("paiements en base", () => {
  it("reprend les lingots d'un achat remboursé, sans passer sous zéro, une fois", async () => {
    const playerId = await newPlayer();
    const reference = `rembourse-${playerId}`;
    await creditPurchase(
      prisma,
      playerId,
      { kind: "ingots", id: "handful" },
      reference,
      new Date(),
    );
    await prisma.player.update({
      where: { id: playerId },
      data: { ingots: 150 },
    });

    expect(await revokePurchase(prisma, reference)).toBe("ingots");
    expect(await ingotsOf(playerId)).toBe(0);
    expect(await revokePurchase(prisma, reference)).toBeNull();
    expect(await revokePurchase(prisma, "inconnu")).toBeNull();
  });

  it("retire le VIP d'un achat remboursé", async () => {
    const playerId = await newPlayer();
    const reference = `vip-rembourse-${playerId}`;
    await creditPurchase(
      prisma,
      playerId,
      { kind: "vip", id: "vip-month" },
      reference,
      new Date(),
    );
    const player = postgresPlayerRepository(prisma, playerId);
    expect((await player.get()).vip.isActive).toBe(true);
    expect(await revokePurchase(prisma, reference)).toBe("vip");
    expect((await player.get()).vip.isActive).toBe(false);
  });

  it("vend la voie payante d'une saison une fois, puis la retire au remboursement", async () => {
    const playerId = await newPlayer();
    // Saison passée : elle ne gêne pas les autres tests, qui lisent la saison en cours.
    const season = await prisma.season.create({
      data: {
        title: `Saison ${playerId}`,
        startsAt: new Date("2001-01-01T00:00:00Z"),
        endsAt: new Date("2001-03-01T00:00:00Z"),
        createdBy: "admin@example.com",
      },
    });
    const product = { kind: "season-pass", id: season.id } as const;
    const reference = `saison-${playerId}`;
    expect(
      await creditPurchase(prisma, playerId, product, reference, new Date()),
    ).toBe("credited");
    expect(
      await creditPurchase(prisma, playerId, product, reference, new Date()),
    ).toBe("replayed");
    expect(
      (await prisma.seasonPass.findMany({ where: { playerId } })).map(
        ({ priceCents, grantedBy }) => [priceCents, grantedBy],
      ),
    ).toEqual([[599, null]]);
    expect(await revokePurchase(prisma, reference)).toBe("season-pass");
    expect(
      await prisma.seasonPass.count({ where: { playerId, refundedAt: null } }),
    ).toBe(0);

    // Rachetée après le remboursement : une nouvelle ligne, l'ancienne reste.
    expect(
      await creditPurchase(
        prisma,
        playerId,
        product,
        `${reference}-2`,
        new Date(),
      ),
    ).toBe("credited");
    expect(
      await prisma.seasonPass.findMany({
        where: { playerId },
        select: { reference: true, refundedAt: true },
        orderBy: { createdAt: "asc" },
      }),
    ).toMatchObject([
      { reference, refundedAt: expect.any(Date) },
      { reference: `${reference}-2`, refundedAt: null },
    ]);

    // Le premier paiement (remboursé) renvoyé par Stripe ne réactive rien.
    await revokePurchase(prisma, `${reference}-2`);
    expect(
      await creditPurchase(prisma, playerId, product, reference, new Date()),
    ).toBe("replayed");
    expect(
      await prisma.seasonPass.count({ where: { playerId, refundedAt: null } }),
    ).toBe(0);
    expect(
      await creditPurchase(
        prisma,
        playerId,
        product,
        `${reference}-4`,
        new Date(),
      ),
    ).toBe("credited");

    // Payée une seconde fois alors qu'elle est active : signalée, pas créditée.
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    expect(
      await creditPurchase(
        prisma,
        playerId,
        product,
        `${reference}-3`,
        new Date(),
      ),
    ).toBe("refused");
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining(`${reference}-3`),
    );
    error.mockRestore();
    await prisma.season.delete({ where: { id: season.id } });
  });
});

describe("offre de bienvenue en base", () => {
  it("crédite lingots et 7 jours de VIP une seule fois, et retire tout au remboursement", async () => {
    const playerId = await newPlayer();
    const welcome = { kind: "welcome", id: "welcome" } as const;
    const now = new Date();
    expect(
      await creditPurchase(
        prisma,
        playerId,
        welcome,
        `bienvenue-${playerId}`,
        now,
      ),
    ).toBe("credited");
    const player = postgresPlayerRepository(prisma, playerId);
    const snapshot = await player.get();
    expect(snapshot.ingots).toBe(500);
    expect(snapshot.vip.isActive).toBe(true);
    expect(snapshot.welcomeOffer).toBe(false);

    // Le même paiement renvoyé par Stripe : rien, et pas d'alerte.
    const replay = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    expect(
      await creditPurchase(
        prisma,
        playerId,
        welcome,
        `bienvenue-${playerId}`,
        now,
      ),
    ).toBe("replayed");
    expect(replay).not.toHaveBeenCalled();
    replay.mockRestore();

    // Un second paiement de l'offre : signalé, rien de plus.
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    expect(
      await creditPurchase(
        prisma,
        playerId,
        welcome,
        `bienvenue-2-${playerId}`,
        now,
      ),
    ).toBe("refused");
    expect(error).toHaveBeenCalled();
    error.mockRestore();
    expect((await player.get()).ingots).toBe(500);

    await revokePurchase(prisma, `bienvenue-${playerId}`);
    const refunded = await player.get();
    expect(refunded.ingots).toBe(0);
    expect(refunded.vip.isActive).toBe(false);
  });
});
