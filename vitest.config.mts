import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/**
 * Seuil de couverture bloquant (CLAUDE.md) : domaine, dépôts, utilitaires,
 * `lib` des features et actions serveur du jeu et des paiements.
 */
export const GATED = {
  lines: 90,
  functions: 90,
  branches: 85,
  statements: 90,
};

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    // Tests contre Postgres : `pnpm test:db` (vitest.db.config.mts).
    exclude: [
      "**/node_modules/**",
      // Le site public a ses propres tests (`pnpm --filter site test`).
      "site/**",
      "src/**/*.db.test.ts",
      "e2e/**",
      // Copies de travail des agents (worktrees) : pas ce dépôt.
      ".claude/**",
    ],
    coverage: {
      provider: "v8",
      // `json` (coverage-final.json) sert aussi à fallow, pour des scores de
      // risque exacts au lieu d'estimations.
      reporter: ["text", "html", "lcov", "json"],
      // Mesurée sur tout le code (pour fallow), mais bloquante seulement sur le
      // domaine pur, les dépôts et les utilitaires (voir `thresholds`). Les
      // écrans sont testés sans seuil (effets visuels peu testables).
      include: ["src/**/*.{ts,tsx}", "scripts/**/*.{ts,mts,mjs}"],
      exclude: [
        "**/*.test.{ts,tsx}",
        "**/*.db.test.ts",
        "**/*.d.ts",
        "src/generated/**",
        "src/test/**",
      ],
      // Seuils par zone (moyenne des fichiers de la zone). Le code qui parle
      // à Postgres (`src/data/server`) a son seuil dans `pnpm test:db`
      // (vitest.db.config.mts), seul à l'exécuter ; session et écrans serveur
      // sont vérifiés en conditions réelles (`pnpm e2e`).
      thresholds: {
        "src/domain/**/*.ts": GATED,
        "src/data/{catalog,mock,player}/**/*.ts": GATED,
        "src/data/repositories.ts": GATED,
        "src/data/server/{rows,notification-state,web-push}.ts": GATED,
        "src/lib/{dates,duration,rng,utils,rate-limit,measure,source,security-headers,launch,admins,money,new-version,sounds}.ts":
          GATED,
        "src/lib/sentry/**/*.ts": GATED,
        "src/lib/supabase/routes.ts": GATED,
        "scripts/import-clubs/{parse,colors,assemble}.ts": GATED,
        // Toute la logique des features, sauf la scène 3D du sachet : elle
        // ne vit qu'avec un contexte WebGL, que jsdom n'a pas. Ce qui s'y
        // calcule est sorti dans des modules testés (pack-geometry,
        // pack-lights, opening-timeline…) ; le reste se vérifie dans un vrai
        // navigateur (skill quality-gate).
        "src/features/*/lib/!(pack-scene).ts": GATED,
        // Actions serveur : seuls points d'entrée de l'état du joueur et des
        // paiements, avec Postgres et Stripe remplacés par des doublures.
        "src/features/game/server/actions.ts": GATED,
        "src/features/payments/server/*.ts": GATED,
        // Seule route ouverte aux visiteurs sans compte.
        "src/features/site-forms/server/*.ts": GATED,
        // Seul endroit d'où part un e-mail du jeu.
        "src/features/emails/server/mailer.ts": GATED,
      },
    },
  },
});
