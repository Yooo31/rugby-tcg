import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { GATED } from "./vitest.config.mjs";

// Tests d'intégration contre un vrai Postgres (Docker) : `pnpm test:db`.
// Séparés des tests unitaires pour que `pnpm test` reste rapide et sans Docker.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Hors de Next.js, `server-only` refuserait d'être chargé.
      "server-only": fileURLToPath(
        new URL("./scripts/test-db/server-only.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    globals: true,
    include: ["src/**/*.db.test.ts"],
    globalSetup: ["./scripts/test-db/global-setup.ts"],
    // Une seule base partagée : les fichiers passent l'un après l'autre.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
    // Le code qui parle à Postgres ne tourne que dans ces tests : son seuil
    // bloquant est ici, le même que celui des tests unitaires. Rapport à part
    // (`coverage/db`), pour ne pas écraser celui que lit fallow.
    coverage: {
      enabled: true,
      provider: "v8",
      reporter: ["text", "json"],
      reportsDirectory: "coverage/db",
      include: ["src/data/server/**/*.ts"],
      exclude: [
        "**/*.test.ts",
        // Envoi réel des notifications (réseau) : testé en unitaire, avec
        // `web-push` remplacé par une doublure (`web-push.test.ts`).
        "src/data/server/web-push.ts",
      ],
      thresholds: { "src/data/server/**/*.ts": GATED },
    },
  },
});
