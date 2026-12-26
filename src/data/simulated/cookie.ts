import { scenarioSchema, type Scenario } from "./scenarios";

/**
 * Cookie qui désigne le joueur simulé et son état de départ :
 * `<joueur>.<scénario>.<scénario>…`. Posé par les tests (`e2e/simule`), c'est
 * un identifiant venu du navigateur : acceptable seulement parce que le
 * serveur simulé n'existe jamais en ligne (`@/lib/simulation`).
 */
export const SIMULATION_COOKIE = "rugby-tcg-simulation";

const PLAYER_ID = /^[a-z0-9-]{1,40}$/;

export interface SimulatedPlayer {
  readonly playerId: string;
  readonly scenarios: readonly Scenario[];
}

/** Valeur du cookie pour ce joueur. */
export function simulationCookie({
  playerId,
  scenarios,
}: SimulatedPlayer): string {
  return [playerId, ...scenarios].join(".");
}

/** Lit le cookie ; `null` s'il est absent ou mal formé. */
export function parseSimulationCookie(
  value: string | undefined,
): SimulatedPlayer | null {
  if (!value) return null;
  const [playerId = "", ...names] = value.split(".");
  if (!PLAYER_ID.test(playerId)) return null;
  const scenarios: Scenario[] = [];
  for (const name of names) {
    const parsed = scenarioSchema.safeParse(name);
    if (!parsed.success) return null;
    scenarios.push(parsed.data);
  }
  return { playerId, scenarios };
}
