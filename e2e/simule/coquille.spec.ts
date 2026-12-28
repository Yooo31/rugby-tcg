import { expect, test } from "@playwright/test";
import { playAs } from "./simulation";

/**
 * Hauteur de la fenêtre et encoches d'une application installée sur iPhone,
 * selon le style de barre d'état lu à l'installation. Chromium ne reproduit pas
 * les défauts d'iOS : ces tests vérifient que leur contournement
 * (`globals.css`) ne fait pas défiler les écrans-scènes.
 */
const IPHONES = [
  { name: "sous la barre d'état", height: 812, top: 0 },
  { name: "plein écran, ancienne icône", height: 874, top: 62 },
] as const;

const SCENES = ["/", "/tour", "/club"] as const;

for (const { name, height, top } of IPHONES)
  test(`iPhone installé, ${name} : les scènes tiennent dans l'écran`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 402, height });
    const devtools = await page.context().newCDPSession(page);
    await devtools.send("Emulation.setSafeAreaInsetsOverride", {
      insets: { top, bottom: 34 },
    });
    await playAs(page);
    for (const path of SCENES) {
      await page.goto(path);
      const tabs = page.getByRole("navigation", {
        name: "Navigation principale",
      });
      await expect(tabs).toBeVisible();
      const box = await tabs.boundingBox();
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBe(height);
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
      ).toBe(height);
    }
  });

test("la barre d'état d'iOS garde sa place au-dessus du jeu", async ({
  page,
}) => {
  await playAs(page);
  await expect(
    page.locator('meta[name="apple-mobile-web-app-status-bar-style"]'),
  ).toHaveAttribute("content", "default");
  // La bande n'est peinte que sur iOS ; ici, on vérifie qu'elle est bien là, en
  // vrai élément.
  await expect(page.locator("body > .status-band")).toHaveCount(1);
});
