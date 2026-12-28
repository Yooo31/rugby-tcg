import { expect, test } from "@playwright/test";
import { ingots, playAs, toast } from "./simulation";

test("la boutique échange des lingots contre des boosters", async ({
  page,
}) => {
  await playAs(page, ["riche"], "/boutique");
  const offers = page.getByRole("region", { name: "Échanger des lingots" });
  await Promise.all([
    expect(toast(page, "Paiement validé : +1 booster")).toBeAttached(),
    offers.getByRole("button", { name: /^\+1 booster/ }).click(),
  ]);
  await expect(ingots(page, 49_900)).toBeVisible();
});

test("sans lingots, rien ne s'achète en boutique", async ({ page }) => {
  await playAs(page, ["sans-booster"], "/boutique");
  const offers = page.getByRole("region", { name: "Échanger des lingots" });
  for (const offer of await offers.getByRole("button").all())
    await expect(offer).toBeDisabled();
});

test("un dos de carte s'achète en lingots, puis s'équipe", async ({ page }) => {
  await playAs(page, ["riche"], "/boutique");
  const backs = page.getByRole("region", { name: "Dos de carte" });
  const night = backs.getByRole("article", { name: "Nuit au stade" });
  await night
    .getByRole("button", { name: "Acheter Nuit au stade pour 150 lingots" })
    .click();
  await expect(ingots(page, 49_850)).toBeVisible();
  await night.getByRole("button", { name: "Équiper" }).click();
  await expect(night.getByRole("button", { name: "Équipé" })).toBeDisabled();
  // L'équipement est arbitré par le serveur : il tient après rechargement.
  await page.reload();
  await expect(
    page
      .getByRole("region", { name: "Dos de carte" })
      .getByRole("article", { name: "Nuit au stade" })
      .getByRole("button", { name: "Équipé" }),
  ).toBeDisabled();
});

test("vingt doublons s'échangent contre un booster", async ({ page }) => {
  await playAs(page, ["doublons"], "/club");
  await page.getByRole("button", { name: "21 doublons, les recycler" }).click();
  const dialog = page.getByRole("dialog", { name: "Recycler vos doublons" });
  await Promise.all([
    expect(toast(page, "Doublons recyclés : +1 booster")).toBeAttached(),
    dialog.getByRole("button", { name: "Recycler 20 doublons" }).click(),
  ]);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "4 boosters à ouvrir" }),
  ).toBeVisible();
});
