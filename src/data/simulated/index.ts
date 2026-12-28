import "server-only";
import { createSeededRng, hashString } from "@/lib/rng";
import { CATALOG_ALBUMS, CLUB_CATALOG } from "../catalog";
import { createMockRepositories } from "../mock/repositories";
import { createMemoryStore } from "../mock/storage";
import type { LeaderboardRepository, PlayerRepository } from "../repositories";
import {
  parseSimulationCookie,
  simulationCookie,
  type SimulatedPlayer,
} from "./cookie";
import { prepareRecord } from "./scenarios";

export { SIMULATION_COOKIE } from "./cookie";

/**
 * Serveur simulé (`RUGBY_TCG_SIMULATION=1`, voir `@/lib/simulation`) : l'état
 * de chaque joueur simulé vit dans la mémoire du serveur, avec les règles du
 * vrai serveur (`createPlayerRepository`). Rien n'est écrit en base.
 */

/** Joueur des requêtes sans cookie (navigation à la main). */
const DEFAULT_PLAYER: SimulatedPlayer = { playerId: "joueur", scenarios: [] };

interface SimulatedRepositories {
  readonly playerId: string;
  readonly player: PlayerRepository;
  readonly leaderboard: LeaderboardRepository;
}

// Gardé sur `globalThis` : `next dev` charge parfois deux fois un module
// (rendu, actions), et les deux doivent voir le même état.
const REGISTRY_KEY = Symbol.for("rugby-tcg.simulated-players");
type Registry = Map<string, SimulatedRepositories>;

function registry(): Registry {
  const scope = globalThis as { [REGISTRY_KEY]?: Registry };
  scope[REGISTRY_KEY] ??= new Map();
  return scope[REGISTRY_KEY];
}

function createSimulatedPlayer(
  key: string,
  { playerId, scenarios }: SimulatedPlayer,
): SimulatedRepositories {
  const now = () => new Date();
  const { player, leaderboard } = createMockRepositories({
    store: createMemoryStore(),
    // Même cookie, mêmes tirages : un échec se rejoue à l'identique.
    rng: createSeededRng(hashString(key)),
    now,
    prepare: (record) =>
      prepareRecord(record, scenarios, {
        now: now(),
        clubs: CLUB_CATALOG,
        albums: CATALOG_ALBUMS,
      }),
  });
  return { playerId, player, leaderboard };
}

/**
 * Dépôts du joueur simulé désigné par le cookie, créés à sa première venue
 * dans l'état de ses scénarios, puis gardés tant que le serveur tourne.
 */
export function simulatedRepositories(
  cookie: string | undefined,
): SimulatedRepositories {
  const parsed = parseSimulationCookie(cookie) ?? DEFAULT_PLAYER;
  const key = simulationCookie(parsed);
  const players = registry();
  const known = players.get(key);
  if (known) return known;
  const created = createSimulatedPlayer(key, parsed);
  players.set(key, created);
  return created;
}
