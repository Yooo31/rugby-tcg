/**
 * Serveur simulé, pour les tests de bout en bout rapides (`pnpm e2e:simule`) :
 * l'état du joueur vit en mémoire (`@/data/simulated`) et un joueur connecté
 * est simulé, sans Supabase ni Postgres.
 *
 * Garde-fou : ce mode contourne l'authentification. Il ne s'allume qu'avec
 * `RUGBY_TCG_SIMULATION=1` sous `next dev`, et jamais sur Vercel. Posée avec
 * `NODE_ENV=production` (`next build`, `next start`) ou sur Vercel, la
 * variable fait échouer le chargement de `next.config.ts`, donc le build et
 * le démarrage : un site en ligne ne peut pas tourner avec.
 */

/** Variable d'environnement qui allume le serveur simulé. */
export const SIMULATION_ENV = "RUGBY_TCG_SIMULATION";

type Env = Readonly<Record<string, string | undefined>>;

export class SimulationForbiddenError extends Error {
  constructor(reason: string) {
    super(
      `${SIMULATION_ENV} est interdit ${reason} : le serveur simulé contourne l'authentification.`,
    );
    this.name = "SimulationForbiddenError";
  }
}

/** Pourquoi le serveur simulé est interdit dans cet environnement, ou `null`. */
function forbiddenReason(env: Env): string | null {
  if (env["NODE_ENV"] === "production") return "en production (NODE_ENV)";
  if (env["VERCEL"] || env["VERCEL_ENV"]) return "sur Vercel";
  return null;
}

/**
 * Le serveur simulé est-il allumé ? Lève `SimulationForbiddenError` si la
 * variable est posée là où il est interdit : mieux vaut un serveur qui refuse
 * de répondre qu'une authentification contournée.
 */
export function isSimulationOn(env: Env): boolean {
  if (env[SIMULATION_ENV] === undefined || env[SIMULATION_ENV] === "")
    return false;
  const reason = forbiddenReason(env);
  if (reason) throw new SimulationForbiddenError(reason);
  return env[SIMULATION_ENV] === "1";
}
