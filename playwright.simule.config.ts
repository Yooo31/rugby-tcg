import { defineConfig, devices } from "@playwright/test";
import {
  SIMULATED_BASE_URL,
  SIMULATED_PORT,
  simulatedEnv,
} from "./scripts/e2e/simulated-env.mjs";

/**
 * Tests de bout en bout sur le serveur simulé (`pnpm e2e:simule`) : l'état
 * du joueur vit dans la mémoire du serveur, préparé par un cookie (voir
 * `e2e/simule/simulation.ts`). Ni Supabase, ni Postgres, ni build : ces tests
 * fabriquent les cas difficiles à obtenir en base (album presque fini,
 * réserve vide, VIP…). L'authentification, la base et l'administration
 * restent testées par `pnpm e2e` (playwright.config.ts).
 *
 * Le serveur simulé n'existe que sous `next dev` : `next build` et
 * `next start` refusent de démarrer avec lui (voir `src/lib/simulation.ts`).
 */
export default defineConfig({
  testDir: "./e2e/simule",
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  // `next dev` compile chaque écran à sa première visite.
  timeout: 60_000,
  expect: { timeout: 20_000 },
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"]
    ? [
        ["github"],
        ["html", { open: "never", outputFolder: "playwright-report-simule" }],
      ]
    : "list",
  outputDir: "test-results-simule",
  use: {
    baseURL: SIMULATED_BASE_URL,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Animations réduites : pas de scène 3D du sachet (elle reste testée par
    // `pnpm e2e`), dont le rendu sans carte graphique prend tout le processeur.
    reducedMotion: "reduce",
  },
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: `pnpm exec next dev --port ${SIMULATED_PORT}`,
    url: `${SIMULATED_BASE_URL}/`,
    env: simulatedEnv(),
    reuseExistingServer: !process.env["CI"],
    timeout: 180_000,
  },
});
