import { expect, test } from "@playwright/test";
import {
  claimFirstStreak,
  gameTabs,
  openAccount,
  PASSWORD,
  signIn,
  signUp,
  uniquePlayer,
} from "./helpers";

test("un second compte sur le même navigateur ne voit rien du premier", async ({
  page,
}) => {
  // Compte A : récupère la série (10 lingots) et ouvre un booster.
  const first = uniquePlayer("Premier");
  await signUp(page, first);
  await claimFirstStreak(page);
  await expect(
    page.getByRole("link", { name: "Boutique : 10 lingots" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ouvrir le booster" }).click();
  await page.getByRole("button", { name: "Tout révéler" }).click();
  await expect(
    page.getByRole("dialog", { name: "Résumé du booster" }),
  ).toBeVisible();

  // Déconnexion depuis le compte.
  await page.goto("/compte");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();

  // Compte B : tout doit repartir de zéro.
  const second = uniquePlayer("Second");
  await signUp(page, second);
  await expect(
    page.getByRole("link", { name: "Boutique : 0 lingots" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Récompenses, 1 à récupérer" }),
  ).toBeVisible();
  await page.goto("/classeur");
  await expect(page.getByRole("button", { name: /, carte / })).toHaveCount(0);
  await page.goto("/compte");
  await expect(page.getByText(second.username)).toBeVisible();
  await expect(page.getByText(first.username)).toHaveCount(0);
});

test("se connecter à un compte existant après un autre ne montre que le sien", async ({
  page,
  browser,
}) => {
  // Compte B créé ailleurs (autre navigateur), sans jouer.
  const second = uniquePlayer("Existant");
  const elsewhere = await browser.newContext();
  await signUp(await elsewhere.newPage(), second);
  await elsewhere.close();

  // Compte A joue sur ce navigateur.
  const first = uniquePlayer("Joueur");
  await signUp(page, first);
  await claimFirstStreak(page);
  await expect(
    page.getByRole("link", { name: "Boutique : 10 lingots" }),
  ).toBeVisible();

  await page.goto("/compte");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();

  // Connexion à B : son solde et sa série, pas ceux de A.
  await signIn(page, second);
  await expect(
    page.getByRole("link", { name: "Boutique : 0 lingots" }),
  ).toBeVisible();
  await page.goto("/compte");
  await expect(page.getByText(second.username)).toBeVisible();
});

test("changer de compte sans recharger la page ne montre que le second", async ({
  page,
  browser,
}) => {
  const second = uniquePlayer("Sans");
  const elsewhere = await browser.newContext();
  await signUp(await elsewhere.newPage(), second);
  await elsewhere.close();

  const first = uniquePlayer("Avec");
  await signUp(page, first);
  await claimFirstStreak(page);
  await expect(
    page.getByRole("link", { name: "Boutique : 10 lingots" }),
  ).toBeVisible();

  // Tout en navigation interne, comme un joueur : aucun rechargement.
  await openAccount(page);
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();
  await page.getByLabel("Adresse e-mail").fill(second.email);
  await page.getByLabel("Mot de passe").fill(PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();

  await expect(gameTabs(page)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Boutique : 0 lingots" }),
  ).toBeVisible();
  await openAccount(page);
  // Next.js garde l'écran Mon club, caché, et annonce le titre de la page aux
  // lecteurs d'écran : on ne regarde que le pseudo qui se voit.
  await expect(
    page
      .getByText(second.username)
      .and(page.locator(":not(#__next-route-announcer__)"))
      .filter({ visible: true }),
  ).toBeVisible();
  await expect(page.getByText(first.username)).toHaveCount(0);
});
