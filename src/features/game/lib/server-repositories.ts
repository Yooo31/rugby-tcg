import {
  createCatalogRepositories,
  type PlayerRepository,
  type Repositories,
} from "@/data";
import { reloadIfOutdated } from "@/lib/new-version";
import { getLeaderboard, playerCommand } from "../server/actions";
import { unwrap } from "./action-result";
import { PLAYER_METHODS, type PlayerMethod } from "./player-command";

/**
 * Attend une action serveur. Si la page date d'avant une mise en production,
 * elle se recharge : le bouton garde son témoin jusque-là, sans annoncer d'échec.
 */
async function current<T>(action: Promise<T>): Promise<T> {
  try {
    return await action;
  } catch (error) {
    if (reloadIfOutdated(error)) return new Promise(() => {});
    throw error;
  }
}

/** Une méthode du dépôt, envoyée au serveur sous forme de commande. */
function remote<M extends PlayerMethod>(method: M) {
  return async (...parameters: Parameters<PlayerRepository[M]>) =>
    unwrap(await current(playerCommand(method, parameters)));
}

/**
 * Dépôts du navigateur : le catalogue est local, l'état du joueur passe par
 * les actions serveur. Un refus revient sous forme d'erreur du domaine,
 * comme avec le mock.
 */
export function createServerRepositories(): Repositories {
  // Chaque méthode du dépôt devient une commande : la liste vient de
  // `PLAYER_METHODS`, qui ne peut en oublier aucune.
  const player = Object.fromEntries(
    PLAYER_METHODS.map((method) => [method, remote(method)]),
  ) as unknown as PlayerRepository;
  return {
    ...createCatalogRepositories(),
    player,
    leaderboard: {
      get: async (region) => unwrap(await current(getLeaderboard(region))),
    },
  };
}
