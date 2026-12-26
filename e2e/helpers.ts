import { expect, type Page } from "@playwright/test";

/** Mot de passe des comptes de test (base locale jetable uniquement). */
export const PASSWORD = "MotDePasseDeTest-2026";

/** Pseudo et adresse uniques, pour que les tests ne se gênent pas entre eux. */
export function uniquePlayer(prefix = "Joueur") {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return {
    username: `${prefix}_${id}`.slice(0, 20),
    email: `${prefix.toLowerCase()}-${id}@rugby-tcg.test`,
  };
}

/** Les onglets du jeu : la preuve qu'on est entré, quel que soit l'écran. */
export function gameTabs(page: Page) {
  return page.getByRole("navigation", { name: "Navigation principale" });
}

/** Récupère la série du premier jour, dans le panneau Récompenses. */
export async function claimFirstStreak(page: Page) {
  await page.getByRole("button", { name: /^Récompenses/ }).click();
  const panel = page.getByRole("dialog", { name: "Récompenses" });
  // L'annonce ne reste que 3,5 s : on la guette avant même de cliquer.
  await Promise.all([
    expect(panel.getByRole("alert")).toHaveText("Récupéré : +10 lingots"),
    panel.getByRole("button", { name: /^Récupérer Jour 1/ }).click(),
  ]);
  await expect(panel.getByText("Tout est récupéré")).toBeVisible();
  await panel.getByRole("button", { name: "Fermer" }).click();
}

/** Ouvre le compte par les onglets, sans recharger la page. */
export async function openAccount(page: Page) {
  await gameTabs(page).getByRole("link", { name: "Mon club" }).click();
  await page.getByRole("link", { name: "Mon compte" }).click();
}

/** Remplit et envoie le formulaire de connexion (sans attendre le résultat). */
async function submitSignIn(page: Page, email: string) {
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

/** Se connecte avec un compte existant et arrive dans le jeu. */
export async function signIn(page: Page, player: { readonly email: string }) {
  await submitSignIn(page, player.email);
  await expect(gameTabs(page)).toBeVisible();
}

/**
 * Se connecte avec ce compte, ou le crée s'il n'existe pas encore (la base
 * locale garde les comptes d'une exécution à l'autre).
 */
export async function signInOrSignUp(
  page: Page,
  player: { readonly username: string; readonly email: string },
) {
  await submitSignIn(page, player.email);
  const home = gameTabs(page);
  const refused = page.getByRole("alert").filter({ hasText: /incorrect/ });
  await expect(home.or(refused)).toBeVisible();
  if (await refused.isVisible()) await signUp(page, player);
}

/** Crée un compte depuis l'écran d'inscription et arrive dans le jeu. */
export async function signUp(
  page: Page,
  player: { readonly username: string; readonly email: string },
) {
  await page.goto("/inscription");
  await page.getByLabel("Pseudo").fill(player.username);
  await page.getByLabel("Adresse e-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(PASSWORD);
  await page.getByLabel(/J'ai 15 ans ou plus/).check();
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(gameTabs(page)).toBeVisible();
}
