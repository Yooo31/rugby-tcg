// Variables d'environnement du serveur simulé (playwright.simule.config.ts).
// Elles l'emportent sur un éventuel `.env.local` : même sur la machine d'un
// développeur, ces tests ne parlent ni au vrai projet Supabase ni à une base.

/** Port de l'application simulée (3200 est celui des tests sur Supabase). */
export const SIMULATED_PORT = 3300;
export const SIMULATED_BASE_URL = `http://localhost:${SIMULATED_PORT}`;

export function simulatedEnv() {
  return {
    // Garde-fou : refusé avec NODE_ENV=production et sur Vercel (src/lib/simulation.ts).
    RUGBY_TCG_SIMULATION: "1",
    // Jamais appelés en mode simulé : des adresses qui ne mènent nulle part.
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:9",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_simule",
    DATABASE_URL: "postgresql://simule:simule@127.0.0.1:9/simule",
    DIRECT_URL: "postgresql://simule:simule@127.0.0.1:9/simule",
    NEXT_PUBLIC_SITE_URL: SIMULATED_BASE_URL,
    ADMIN_EMAILS: "",
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: "",
    VAPID_PRIVATE_KEY: "",
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: "",
    NEXT_PUBLIC_SENTRY_DSN: "",
    NEXT_TELEMETRY_DISABLED: "1",
  };
}
