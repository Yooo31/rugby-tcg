import {
  createCatalogRepositories,
  type PlayerRepository,
  type Repositories,
} from "@/data";
import { getLeaderboard, playerCommand } from "../server/actions";
import { unwrap } from "./action-result";
import { PLAYER_METHODS, type PlayerMethod } from "./player-command";

/** Une méthode du dépôt, envoyée au serveur sous forme de commande. */
function remote<M extends PlayerMethod>(method: M) {
  return async (...parameters: Parameters<PlayerRepository[M]>) =>
    unwrap(await playerCommand(method, parameters));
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
      get: async (region) => unwrap(await getLeaderboard(region)),
    },
  };
}
