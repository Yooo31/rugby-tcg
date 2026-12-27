import { SIMULATION_ENV } from "@/lib/simulation";
import { simulatedPlayer } from "./simulation";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "rugby-tcg-simulation" ? { value: "cookie-1.riche" } : undefined,
  }),
}));

describe("joueur simulé de la requête", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("n'existe pas hors du serveur simulé", async () => {
    vi.stubEnv(SIMULATION_ENV, "");
    expect(await simulatedPlayer()).toBeNull();
  });

  it("vient du cookie sous le serveur simulé", async () => {
    vi.stubEnv(SIMULATION_ENV, "1");
    const simulated = await simulatedPlayer();
    expect(simulated?.playerId).toBe("cookie-1");
    expect((await simulated!.player.get()).ingots).toBeGreaterThan(0);
  });

  it("lève une erreur en production plutôt que de contourner la session", async () => {
    vi.stubEnv(SIMULATION_ENV, "1");
    vi.stubEnv("NODE_ENV", "production");
    await expect(simulatedPlayer()).rejects.toThrow(/interdit en production/);
  });
});
