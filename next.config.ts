import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { LEGACY_REDIRECTS } from "./src/lib/legacy-redirects";
import {
  securityContextFrom,
  securityHeaders,
} from "./src/lib/security-headers";
import { isSimulationOn } from "./src/lib/simulation";

// Garde-fou du serveur simulé (tests de bout en bout) : `next build`,
// `next start` et Vercel refusent de démarrer si `RUGBY_TCG_SIMULATION` est
// posée. Seul `next dev` l'accepte.
isSimulationOn(process.env);

const SECURITY_HEADERS = securityHeaders(securityContextFrom(process.env));

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // La pastille de développement recouvrait un onglet ou les lingots selon son
  // coin ; les erreurs, elles, s'affichent toujours.
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        // Tailwind ne traite que le CSS global : les CSS Modules doivent garder
        // leur traitement natif, sinon leurs classes ne sont plus exportées.
        condition: { not: { path: /\.module\.css$/ } },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Ne pas annoncer la technologie du serveur.
  poweredByHeader: false,
  // L'outil `prisma` (migrations) n'a rien à faire à l'exécution : Next.js
  // embarquait ses moteurs pour toutes les bases de données (plus de 15 Mo).
  outputFileTracingExcludes: {
    "/*": ["./node_modules/.pnpm/prisma@*/**/*"],
  },
  redirects: async () => [...LEGACY_REDIRECTS],
  // Certains navigateurs et outils demandent /favicon.ico sans lire la page :
  // on leur sert l'icône du site plutôt qu'une erreur 404 en console.
  rewrites: async () => [{ source: "/favicon.ico", destination: "/icon.svg" }],
  async headers() {
    return [
      { source: "/(.*)", headers: SECURITY_HEADERS },
      {
        // Le service worker ne doit jamais être servi depuis un cache.
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
    ];
  },
};

/**
 * Sentry : les erreurs du navigateur passent par `/monitoring`, une route du
 * site qui les relaie (pas de domaine tiers dans la CSP, pas de blocage par
 * les bloqueurs de publicité). Les source maps ne sont envoyées que si
 * `SENTRY_AUTH_TOKEN` est défini, puis supprimées du build.
 */
export default withSentryConfig(nextConfig, {
  org: process.env["SENTRY_ORG"],
  project: process.env["SENTRY_PROJECT"],
  authToken: process.env["SENTRY_AUTH_TOKEN"],
  silent: !process.env["CI"],
  tunnelRoute: "/monitoring",
  widenClientFileUpload: true,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  // Erreurs seulement (`tracesSampleRate: 0`, `src/lib/sentry/options.ts`) :
  // le code des traces et des messages de débogage quitte le bundle du
  // navigateur (Turbopack l'applique par `compiler.define`).
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
    excludeTracing: true,
  },
});
