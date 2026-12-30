import { expect, test } from "@playwright/test";
import { ingots, playAs, toast } from "./simulation";

const INSTALL = "Ajouter le jeu à l'écran d'accueil";

test("l'écran d'accueil prend la place de la mission 1, jusqu'à l'ouverture depuis l'icône", async ({
  page,
}) => {
  await playAs(page, ["a-installer"]);
  const prompt = page.getByRole("dialog", { name: INSTALL });
  await expect(prompt).toBeVisible();
  await prompt.getByRole("button", { name: "Plus tard" }).click();
  await expect(prompt).toBeHidden();

  await page.getByRole("button", { name: /^Missions/ }).click();
  const missions = page.getByRole("list", { name: "Missions du jour" });
  await expect(missions.getByRole("listitem")).toHaveCount(2);
  const slot = missions.getByRole("listitem").first();
  await expect(slot).toContainText(INSTALL);
  await slot.getByRole("button").click();
  await expect(prompt).toBeVisible();

  // Le jeu s'ouvre maintenant depuis son icône.
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query) =>
      query.includes("display-mode: standalone")
        ? original("all")
        : original(query);
  });
  await page.goto("/");
  await Promise.all([
    expect(toast(page, "Récupéré : +100 lingots")).toBeAttached(),
    prompt.getByRole("button", { name: "Récupérer" }).click(),
  ]);
  await expect(ingots(page, 100)).toBeAttached();
});
