import { expect, test, type Page } from "@playwright/test";
import { signUp, uniquePlayer } from "./helpers";

const CARDS = 5;

/** Bouton principal du plein écran : le même du début à la fin. */
const mainButton = (page: Page) =>
  page.getByRole("dialog").getByRole("button", {
    name: /Retourner|Carte suivante|résumé|Ouvrir un autre/,
  });

test("l'ouverture se joue d'un seul bouton, qui ne bouge jamais", async ({
  page,
}) => {
  // Inscription, scène 3D sans carte graphique, puis cinq cartes.
  test.slow();
  await signUp(page, uniquePlayer("Ouvreur"));
  await page.goto("/boosters");
  await page.getByRole("button", { name: "Ouvrir le booster" }).click();

  const button = mainButton(page);
  await expect(button).toHaveText("Retourner la carte", { timeout: 30_000 });
  const place = await button.boundingBox();

  for (let card = 1; card <= CARDS; card += 1) {
    await expect(
      page.getByRole("list", { name: `Carte ${card} sur ${CARDS}` }),
    ).toBeVisible();
    await button.click();
    await expect(button).toHaveText(
      card === CARDS ? "Voir le résumé" : "Carte suivante",
    );
    // Une seule carte est lisible : celle qu'on vient de retourner.
    await expect(page.getByRole("dialog").getByRole("article")).toHaveCount(1);
    expect(await button.boundingBox()).toEqual(place);
    await button.click();
  }

  await expect(
    page.getByRole("heading", { name: "Essai transformé" }),
  ).toBeVisible();
  await expect(button).toHaveText(/Ouvrir un autre \(2\)/);
  expect(await button.boundingBox()).toEqual(place);

  // Aucune carte du résumé n'est cachée par le bouton, ni hors de l'écran.
  const cards = page.getByRole("dialog").getByRole("listitem");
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
