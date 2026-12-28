import { defineConfig, devices } from "@playwright/test";

/** Parcours du site construit (`pnpm --filter site build` d'abord) : `pnpm e2e:site`. */
const PORT = 4130;
const ADRESSE = `http://localhost:${PORT}`;
const CI = Boolean(process.env["CI"]);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI
    ? [
        ["github"],
        ["html", { open: "never", outputFolder: "playwright-report" }],
      ]
    : "list",
  outputDir: "test-results",
  use: {
    baseURL: ADRESSE,
    locale: "fr-FR",
    // Loin de Paris : le club du jour doit rester le même pour tous.
    timezoneId: "America/Martinique",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "bureau", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `pnpm exec astro preview --ignore-lock --port ${PORT}`,
    url: `${ADRESSE}/`,
    reuseExistingServer: !CI,
  },
});
