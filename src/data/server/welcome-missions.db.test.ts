import {
  INSTALL_REWARD,
  NOTIFICATIONS_REWARD,
  RewardNotClaimableError,
} from "@/domain";
import { createSeededRng } from "@/lib/rng";
import { createAuthUser, createTestPrisma, seedClubs } from "@/test/db";
import { CATALOG_ALBUMS, CLUB_CATALOG } from "../catalog";
import { createPlayerRepository } from "../player/repository";
import { saveSubscription } from "./notifications";
import { createPrismaPlayerStore, ensurePlayerRow } from "./prisma-store";

const prisma = createTestPrisma();

beforeAll(() => seedClubs(prisma));
afterAll(() => prisma.$disconnect());

async function newPlayer() {
  const playerId = await createAuthUser(prisma);
  await ensurePlayerRow(prisma, playerId);
  const repository = createPlayerRepository({
    store: createPrismaPlayerStore(prisma, playerId),
    clubs: CLUB_CATALOG,
    albums: CATALOG_ALBUMS,
    rng: createSeededRng(3),
    now: () => new Date("2026-12-26T09:00:00Z"),
  });
  return { playerId, repository };
}

const subscribe = (playerId: string) =>
  saveSubscription(prisma, playerId, {
    endpoint: `https://push.test/bienvenue-${Math.random()}`,
    p256dh: "clé",
    auth: "secret",
  });

const statuses = async (repository: {
  get: () => Promise<{
    welcomeMissions: readonly { mission: { id: string }; status: string }[];
  }>;
}) =>
  (await repository.get()).welcomeMissions.map(({ mission, status }) => [
    mission.id,
    status,
  ]);

describe("missions de bienvenue en base", () => {
  it("valide les notifications à l'abonnement et ne les récompense qu'une fois", async () => {
    const { playerId, repository } = await newPlayer();
    await subscribe(playerId);
    await repository.openBooster();
    await repository.claimWelcomeMission("first-booster");
    expect(await statuses(repository)).toEqual([
      ["first-booster", "claimed"],
      ["notifications", "claimable"],
    ]);

    const before = await repository.get();
    const after = await repository.claimWelcomeMission("notifications");
    expect(after.ingots).toBe(before.ingots + NOTIFICATIONS_REWARD.ingots);

    // Un nouvel appareil ne rouvre pas la mission.
    await subscribe(playerId);
    expect(await statuses(repository)).toEqual([
      ["first-booster", "claimed"],
      ["notifications", "claimed"],
    ]);
    await expect(
      repository.claimWelcomeMission("notifications"),
    ).rejects.toBeInstanceOf(RewardNotClaimableError);
  });

  it("laisse de côté une mission qui ne s'applique pas au joueur", async () => {
    const { playerId, repository } = await newPlayer();
    await prisma.welcomeMission.create({
      data: { playerId, missionId: "first-booster", status: "waived" },
    });
    await subscribe(playerId);
    expect(await statuses(repository)).toEqual([
      ["notifications", "claimable"],
    ]);
  });

  it("garde une mission proposée, qui prend la place d'une mission du jour", async () => {
    const { playerId, repository } = await newPlayer();
    // Avant le premier booster, rien n'est proposé.
    expect(
      (await repository.proposeWelcomeMission("install")).missions,
    ).toHaveLength(2);
    await repository.openBooster();
    await repository.claimWelcomeMission("first-booster");
    await repository.proposeWelcomeMission("install");
    expect((await repository.get()).missions).toHaveLength(1);

    const installed = await repository.completeInstallMission();
    expect(installed.missions).toHaveLength(2);
    const before = installed.ingots;
    const claimed = await repository.claimWelcomeMission("install");
    expect(claimed.ingots).toBe(before + INSTALL_REWARD.ingots);

    // L'abonnement réussit une mission seulement proposée.
    await repository.proposeWelcomeMission("notifications");
    expect((await repository.get()).missions).toHaveLength(1);
    await subscribe(playerId);
    expect((await repository.get()).missions).toHaveLength(2);
    expect(await statuses(repository)).toEqual([
      ["first-booster", "claimed"],
      ["install", "claimed"],
      ["notifications", "claimable"],
    ]);
  });
});
