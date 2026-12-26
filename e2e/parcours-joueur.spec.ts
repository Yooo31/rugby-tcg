import { expect, test, type Page } from "@playwright/test";
import { claimFirstStreak, signUp, uniquePlayer } from "./helpers";

/**
 * Attend le bouton « Passer », qui n'existe qu'en 3D : la scène se lance vraiment.
 * Sans carte graphique, il peut disparaître entre deux regards de Playwright ;
 * un observateur posé avant le clic, lui, ne le manque pas.
 */
const watchOpening3D = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        new MutationObserver((_, observer) => {
          const buttons = [...document.querySelectorAll("button")];
          if (!buttons.some(({ textContent }) => textContent === "Passer"))
            return;
          observer.disconnect();
          resolve();
        }).observe(document.body, { childList: true, subtree: true });
      }),
  );

test("un nouveau joueur s'inscrit, ouvre un booster et entre au classement", async ({
  page,
}) => {
  const player = uniquePlayer();
  await signUp(page, player);

  // Série de connexion : la récompense du premier jour.
  await claimFirstStreak(page);

  // Ouverture d'un booster gratuit.
  await expect(page.locator('[data-scene="live"] canvas')).toBeVisible();
  const played = watchOpening3D(page);
  await page.getByRole("button", { name: "Ouvrir le booster" }).click();
  await played;
  await page.getByRole("button", { name: "Tout révéler" }).click();
  await expect(
    page.getByRole("dialog", { name: "Résumé du booster" }),
  ).toBeVisible();

  // Rangées, les cartes rejoignent leur région sur Le Tour, une seule fois.
  await page.getByRole("button", { name: "Ranger dans leur région" }).click();
  await expect(page).toHaveURL(/\/tour$/);
  await expect(
    page.getByRole("status").filter({ hasText: /^5 cartes rangées : / }),
  ).toBeAttached({ timeout: 15_000 });

  // Elles sont aussi dans le classeur, signalées comme nouvelles.
  await page.goto("/classeur");
  await expect(
    page.getByRole("button", { name: /, carte .*nouvelle carte/ }).first(),
  ).toBeVisible();

  // Le joueur apparaît au classement, sous son pseudo.
  await page.goto("/classement");
  const board = page.getByRole("list", { name: "Classement" });
  await expect(board.getByText(`${player.username} (vous)`)).toBeVisible();

  // Ses données se téléchargent (RGPD), sans rien d'un autre joueur.
  const response = await page.request.get("/compte/donnees");
  expect(response.status()).toBe(200);
  const data = (await response.json()) as {
    account: { email: string };
    player: { username: string; boosterOpenings: unknown[] };
  };
  expect(data.account.email).toBe(player.email);
  expect(data.player.username).toBe(player.username);
  expect(data.player.boosterOpenings).toHaveLength(1);
});

test("l'offre de bienvenue s'ouvre depuis l'écran Boosters, et l'on en revient", async ({
  page,
}) => {
  await signUp(page, uniquePlayer());
  await page.getByRole("link", { name: "Offre de bienvenue" }).click();
  await expect(
    page.getByRole("region", { name: "Offre de bienvenue" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Retour" }).click();
  await expect(
    page.getByRole("button", { name: "Ouvrir le booster" }),
  ).toBeVisible();
});

test("un visiteur sans compte est renvoyé vers la connexion", async ({
  page,
}) => {
  await page.goto("/classeur");
  await expect(page).toHaveURL(/\/connexion\?next=%2Fclasseur$/);
  await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();
});

test("une ancienne adresse mène au bon écran, album compris", async ({
  page,
}) => {
  await signUp(page, uniquePlayer());
  await page.goto("/albums/region-bre");
  await expect(page).toHaveURL(/\/classeur\/region-bre$/);
  await expect(page.getByRole("heading", { name: "Bretagne" })).toBeVisible();
  await page.goto("/missions");
  await expect(page.getByRole("button", { name: /^Missions/ })).toBeVisible();
});
