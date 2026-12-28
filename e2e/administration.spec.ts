import { expect, test } from "@playwright/test";
import { E2E_ADMIN_EMAIL, E2E_BASE_URL } from "../scripts/e2e/env.mjs";
import { signInOrSignUp, signUp, uniquePlayer } from "./helpers";

test("l'administration est introuvable pour un joueur", async ({ page }) => {
  await signUp(page, uniquePlayer());
  await page.goto("/admin");
  await expect(
    page.getByText(/introuvable|could not be found|404/i).first(),
  ).toBeVisible();
  await expect(page.getByText("Joueurs et ouvertures")).toHaveCount(0);
});

test("un administrateur voit le tableau de bord et ce que le site a reçu", async ({
  page,
  playwright,
}, testInfo) => {
  // Un seul compte administrateur possible : un seul projet l'utilise.
  test.skip(testInfo.project.name !== "bureau", "compte administrateur unique");
  await signInOrSignUp(page, {
    username: "Arbitre_e2e",
    email: E2E_ADMIN_EMAIL,
  });
  await page.goto("/admin");
  await expect(page.getByText("Joueurs et ouvertures")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Rétention" })).toBeVisible();

  await page.getByRole("link", { name: "Revenus" }).click();
  await expect(
    page.getByRole("heading", { name: /^Revenu du mois/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Scénarios de economie.md" }),
  ).toBeVisible();

  // Un visiteur du site public écrit, sans compte ; l'admin le lit.
  const club = `Club ${Date.now()}`;
  const visitor = await playwright.request.newContext();
  const reply = await visitor.post(`${E2E_BASE_URL}/api/site/demande`, {
    headers: { origin: "https://rugby-tcg.fr" },
    form: {
      kind: "club",
      topic: "logo",
      organisation: club,
      name: "Léa",
      role: "Présidente",
      email: "lea@club.test",
      message: "",
    },
  });
  expect(reply.status()).toBe(200);
  await page.getByRole("link", { name: "Site", exact: true }).click();
  const request = page.getByRole("listitem").filter({ hasText: club });
  await request.getByRole("button", { name: "Marquer comme traitée" }).click();
  await request.getByRole("button", { name: "Supprimer" }).click();
  await expect(request).toHaveCount(0);
});
