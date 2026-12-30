import { expect, test } from "@playwright/test";
import { signUp, uniquePlayer } from "./helpers";

/** Petit téléphone, puis téléphone à encoche (haut et bas). */
const SCREENS = [
  { width: 360, height: 600, insets: { top: 0, bottom: 0 } },
  { width: 390, height: 780, insets: { top: 47, bottom: 34 } },
];

/**
 * L'attente ci-dessous s'arrête au pixel près : la fin de la montée peut laisser
 * quelques millièmes de pixel, invisibles, qui ne sont pas un débordement.
 */
const ROUNDING = 0.5;

test("la fiche d'une région tient à l'écran, et ses cartes ne glissent qu'à l'horizontale", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "La fiche n'est en bas de l'écran que sur téléphone.");
  await signUp(page, uniquePlayer());
  const device = await page.context().newCDPSession(page);

  for (const { width, height, insets } of SCREENS) {
    await page.setViewportSize({ width, height });
    await device.send("Emulation.setSafeAreaInsetsOverride", { insets });
    await page.goto("/tour");
    await page.getByRole("button", { name: /^Bretagne, / }).press("Enter");
    const sheet = page.getByRole("region", { name: "Bretagne" });
    const row = sheet.getByRole("list", { name: "Clubs manquants" });
    const card = row.getByRole("button").first();

    // La fiche monte : elle s'arrête au bas de l'écran.
    await expect
      .poll(async () => {
        const box = await sheet.boundingBox();
        return box && Math.round(box.y + box.height);
      })
      .toBe(height);
    const rowBox = (await row.boundingBox())!;
    const cardBox = (await card.boundingBox())!;
    const binderBox = (await sheet
      .getByRole("link", { name: "Classeur" })
      .boundingBox())!;
    expect(cardBox.y).toBeGreaterThanOrEqual(rowBox.y - ROUNDING);
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(
      rowBox.y + rowBox.height + ROUNDING,
    );
    expect(binderBox.y + binderBox.height).toBeLessThanOrEqual(
      height - insets.bottom + ROUNDING,
    );

    // Un glissement oblique ne fait défiler que la largeur.
    const scrolled = await row.evaluate((list) => {
      list.scrollBy({ left: 80, top: 80 });
      const sheetElement = list.closest("section");
      return [list.scrollLeft > 0, list.scrollTop, sheetElement?.scrollTop];
    });
    expect(scrolled).toEqual([true, 0, 0]);

    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  }
});
