import { test, type Page } from "@playwright/test";
import {
  SIMULATION_COOKIE,
  simulationCookie,
} from "../../src/data/simulated/cookie";
import type { Scenario } from "../../src/data/simulated/scenarios";

/**
 * Entre dans le jeu comme un joueur simulé tout neuf, préparé par ces
 * scénarios (voir `src/data/simulated/scenarios.ts`), puis ouvre `path`.
 * Chaque appel crée un joueur distinct : les tests ne se gênent pas.
 */
export async function playAs(
  page: Page,
  scenarios: readonly Scenario[] = [],
  path = "/",
) {
  const playerId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await page.context().addCookies([
    {
      name: SIMULATION_COOKIE,
      value: simulationCookie({ playerId, scenarios }),
      url: test.info().project.use.baseURL,
    },
  ]);
  await page.goto(path);
}

/** Solde de lingots, lu dans la pastille de la boutique (en-tête). */
export function ingots(page: Page, amount: number) {
  return page.getByRole("link", { name: `Boutique : ${amount} lingots` });
}

/**
 * Annonce du résultat d'une action (`useToast`) : `status` dans la page,
 * `alert` dans une fenêtre. Elle ne reste que quelques secondes : la guetter
 * en même temps que le clic (`Promise.all`).
 */
export function toast(page: Page, message: string | RegExp) {
  return page
    .getByRole("status")
    .or(page.getByRole("alert"))
    .filter({ hasText: message });
}
