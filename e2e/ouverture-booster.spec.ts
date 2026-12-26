import { expect, test, type Page } from "@playwright/test";
import { signUp, uniquePlayer } from "./helpers";

const CARDS = 5;

const dialog = (page: Page) => page.getByRole("dialog");

test("l'ouverture se joue d'un seul bouton, qui ne bouge jamais", async ({
  page,
}) => {
  // Inscription, scène 3D sans carte graphique, puis cinq cartes.
  test.slow();
  await signUp(page, uniquePlayer("Ouvreur"));
  await page.getByRole("button", { name: "Ouvrir le booster" }).click();

  const button = dialog(page).getByRole("button", {
    name: /Retourner la carte|Carte suivante|Voir le résumé/,
  });
  await expect(button).toHaveText("Retourner la carte", { timeout: 30_000 });
  const place = await button.boundingBox();
  await button.click();

  for (let card = 1; card <= CARDS; card += 1) {
    // Une seule carte est lisible : celle qui vient de se retourner.
    await expect(dialog(page).getByRole("article")).toHaveCount(1);
    await expect(button).toHaveText(
      card === CARDS ? "Voir le résumé" : "Carte suivante",
    );
    expect(await button.boundingBox()).toEqual(place);
    const next =
      card === CARDS
        ? page.getByRole("dialog", { name: "Résumé du booster" })
        : page.getByRole("list", { name: `Carte ${card + 1} sur ${CARDS}` });
    // Un toucher pendant le retournement est ignoré : on insiste.
    await expect(async () => {
      await button.click({ timeout: 1000 });
      await expect(next).toBeVisible({ timeout: 500 });
    }).toPass();
  }

  const again = dialog(page).getByRole("button", {
    name: "Encore un booster (2)",
  });
  expect(await again.boundingBox()).toEqual(place);

  // Aucune carte du résumé n'est cachée par le bouton, ni hors de l'écran.
  const cards = dialog(page).getByRole("listitem");
  await expect(cards).toHaveCount(CARDS);
  const { width } = page.viewportSize()!;
  await expect(async () => {
    for (const item of await cards.all()) {
      const box = (await item.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(place!.y);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
  }).toPass();
});

test("l'écran Boosters tient sans défiler, et change de sachet", async ({
  page,
}) => {
  await signUp(page, uniquePlayer("Glisseur"));
  await expect(
    page.getByRole("heading", { name: "3 boosters à ouvrir" }),
  ).toBeVisible();
  for (const height of [600, 844]) {
    await page.setViewportSize({ width: 360, height });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(
      page.getByRole("button", { name: "Ouvrir le booster" }),
    ).toBeInViewport({ ratio: 1 });
  }
  await page.getByRole("button", { name: "Booster général" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("link", { name: "Voir le pass VIP" }),
  ).toBeVisible();
});
