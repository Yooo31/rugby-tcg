import { expect, test } from "@playwright/test";
import { ingots, playAs } from "./simulation";

test("un joueur neuf ouvre un booster et range ses cartes", async ({
  page,
}) => {
  await playAs(page);
  await expect(
    page.getByRole("heading", { name: "3 boosters à ouvrir" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ouvrir le booster" }).click();
  await page.getByRole("button", { name: "Tout révéler" }).click();
  const summary = page.getByRole("dialog", { name: "Résumé du booster" });
  await expect(summary.getByRole("listitem")).toHaveCount(5);
  await summary
    .getByRole("button", { name: "Ranger dans leur région" })
    .click();
  await expect(page).toHaveURL(/\/tour$/);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "2 boosters à ouvrir" }),
  ).toBeVisible();
});

test("réserve vide et aucun lingot : le jeu mène aux missions", async ({
  page,
}) => {
  await playAs(page, ["sans-booster"]);
  await expect(
    page.getByRole("heading", { name: "Réserve vide" }),
  ).toBeVisible();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(ingots(page, 0)).toBeVisible();
  await page.getByRole("button", { name: "Gagner des lingots" }).click();
  await expect(
    page.getByRole("dialog", { name: "Missions du jour" }),
  ).toBeVisible();
});

test("réserve vide : un booster s'échange contre des lingots", async ({
  page,
}) => {
  await playAs(page, ["sans-booster", "riche"]);
  await expect(
    page.getByRole("heading", { name: "Réserve vide" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /1 booster contre 100 ?lingots/ })
    .click();
  await expect(ingots(page, 49_900)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Ouvrir le booster" }),
  ).toBeVisible();
});

test("booster départemental, payé en lingots", async ({ page }) => {
  await playAs(page, ["riche"]);
  await page.getByRole("button", { name: "Booster régional" }).click();
  await page.getByRole("button", { name: /^Territoire/ }).click();
  const picker = page.getByRole("dialog", { name: "Quel territoire ?" });
  await picker.getByRole("button", { name: /^Département/ }).click();
  await picker.getByRole("button", { name: /^Haute-Garonne/ }).click();
  await expect(
    page.getByRole("heading", { name: "Booster départemental" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Ouvrir.*200 ?lingots/ }).click();
  await page.getByRole("button", { name: "Tout révéler" }).click();
  const summary = page.getByRole("dialog", { name: "Résumé du booster" });
  await expect(summary.getByRole("listitem")).toHaveCount(5);
  await summary
    .getByRole("button", { name: "Ranger dans leur région" })
    .click();
  await expect(ingots(page, 49_800)).toBeVisible();
});

test("le VIP ouvre son booster sans commune", async ({ page }) => {
  await playAs(page, ["vip"]);
  await expect(
    page.getByRole("heading", { name: "5 boosters à ouvrir" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Booster VIP" }).click();
  await expect(
    page.getByRole("heading", { name: "Booster VIP" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Ouvrir/ }).click();
  await page.getByRole("button", { name: "Tout révéler" }).click();
  const summary = page.getByRole("dialog", { name: "Résumé du booster" });
  await expect(summary.getByRole("listitem")).toHaveCount(5);
  // Chaque carte dit sa rareté : aucune commune.
  await expect(summary.getByRole("article", { name: /, carte / })).toHaveCount(
    5,
  );
  await expect(
    summary.getByRole("article", { name: /, carte commune$/ }),
  ).toHaveCount(0);
});

test("sans lingots, le booster régional dit combien il manque", async ({
  page,
}) => {
  await playAs(page, ["sans-booster"]);
  await page.getByRole("button", { name: "Booster régional" }).click();
  await page.getByRole("button", { name: /Ouvrir.*150 ?lingots/ }).click();
  const shortage = page.getByRole("dialog", { name: "Il manque 150 lingots" });
  await expect(
    shortage.getByRole("button", { name: "Voir mes missions" }),
  ).toBeVisible();
});
