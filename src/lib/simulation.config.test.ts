import { SIMULATION_ENV } from "./simulation";

// Le garde-fou tient au chargement de `next.config.ts` : `next build`,
// `next start` et Vercel le chargent avant toute chose.
describe("next.config.ts et le serveur simulé", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("refuse de se charger en production avec le serveur simulé", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv(SIMULATION_ENV, "1");
    await expect(import("../../next.config")).rejects.toThrow(
      /RUGBY_TCG_SIMULATION est interdit en production/,
    );
  });

  it("refuse de se charger sur Vercel avec le serveur simulé", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv(SIMULATION_ENV, "1");
    await expect(import("../../next.config")).rejects.toThrow(/sur Vercel/);
  });

  it("se charge normalement sans lui", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv(SIMULATION_ENV, "");
    await expect(import("../../next.config")).resolves.toHaveProperty(
      "default",
    );
  });
});
