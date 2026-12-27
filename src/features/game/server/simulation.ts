import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { SIMULATION_COOKIE, simulatedRepositories } from "@/data/simulated";
import { isSimulationOn } from "@/lib/simulation";

/**
 * Joueur simulé de la requête, ou `null` hors du serveur simulé (toujours en
 * production : `isSimulationOn` y lève une erreur si la variable est posée).
 * Seuls les points d'entrée du jeu (`actions.ts`, `InitialPlayer`) le
 * consultent, avant la session Supabase.
 */
export async function simulatedPlayer() {
  if (!isSimulationOn(process.env)) return null;
  // Le joueur simulé lit l'heure (réserve, missions) : comme la vraie
  // session, au moment de la requête seulement, jamais pendant un pré-rendu.
  await connection();
  const jar = await cookies();
  return simulatedRepositories(jar.get(SIMULATION_COOKIE)?.value);
}
