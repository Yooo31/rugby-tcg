import { expect, test } from "@playwright/test";
import { ingots, playAs, toast } from "./simulation";

test("la série du premier jour se récupère d'un geste", async ({ page }) => {
  await playAs(page);
  await page.getByRole("button", { name: /^Récompenses/ }).click();
  const panel = page.getByRole("dialog", { name: "Récompenses" });
  await Promise.all([
    expect(toast(page, "Récupéré : +10 lingots")).toBeAttached(),
    panel.getByRole("button", { name: /^Récupérer Jour 1/ }).click(),
  ]);
  await expect(panel.getByText("Tout est récupéré")).toBeVisible();
  await panel.getByRole("button", { name: "Fermer" }).click();
  await expect(ingots(page, 10)).toBeVisible();
});

test("les missions terminées se récupèrent", async ({ page }) => {
  await playAs(page, ["missions-terminees", "sans-booster"]);
  await page.getByRole("button", { name: /^Missions/ }).click();
  const panel = page.getByRole("dialog", { name: "Missions du jour" });
  const claims = panel.getByRole("button", { name: /^Récupérer / });
  // Deux missions par jour pour un joueur sans pass.
  await expect(claims).toHaveCount(2);
  await Promise.all([
    expect(toast(page, /^Récupéré : \+\d+ lingots$/)).toBeAttached(),
    claims.first().click(),
  ]);
  await expect(claims).toHaveCount(1);
  await expect(ingots(page, 0)).toBeHidden();
});

test("le VIP a deux missions de plus", async ({ page }) => {
  await playAs(page, ["vip", "missions-terminees"]);
  await page.getByRole("button", { name: /^Missions/ }).click();
  const panel = page.getByRole("dialog", { name: "Missions du jour" });
  await expect(panel.getByRole("button", { name: /^Récupérer / })).toHaveCount(
    4,
  );
});

test("un album presque fini dit ce qui manque", async ({ page }) => {
  await playAs(page, ["album-presque-fini"], "/classeur/division-top14");
  await expect(
    page.getByRole("heading", { name: /^Top 14 13 sur 14/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Manquants" }).click();
  await expect(
    page.getByRole("article", { name: /, carte manquante$/ }),
  ).toHaveCount(1);
});

test("un album complet rapporte sa récompense, une seule fois", async ({
  page,
}) => {
  await playAs(page, ["album-complet"], "/classeur/division-top14");
  await expect(
    page.getByRole("heading", { name: /^Top 14 14 sur 14/ }),
  ).toBeVisible();
  await Promise.all([
    expect(toast(page, /^Récupéré : \+/)).toBeAttached(),
    page.getByRole("button", { name: /^Prendre la récompense/ }).click(),
  ]);
  await expect(page.getByText("Récompense récupérée")).toBeVisible();
  // +70 lingots et 1 booster, gardés par le serveur.
  await page.goto("/");
  await expect(ingots(page, 70)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "4 boosters à ouvrir" }),
  ).toBeVisible();
  await page.goto("/classeur/division-top14");
  await expect(page.getByText("Récompense récupérée")).toBeVisible();
});
