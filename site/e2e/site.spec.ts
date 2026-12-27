import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  "/",
  "/jouer/",
  "/jouer/club-du-jour/",
  "/jouer/quiz-blasons-rugby/",
  "/clubs/",
  "/clubs/region/occitanie/",
  "/clubs/departement/haute-garonne/",
  "/clubs/division/federale-3/",
  "/questions/",
  "/espace-clubs/",
  "/partenaires/",
  "/mentions-legales/",
];

for (const adresse of PAGES)
  test(`${adresse} : accessible, sans erreur ni débordement`, async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on("pageerror", (erreur) => erreurs.push(erreur.message));
    page.on("response", (reponse) => {
      if (reponse.status() >= 400) erreurs.push(reponse.url());
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(adresse, { waitUntil: "networkidle" });

    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
    const debord = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(debord).toBeLessThanOrEqual(0);
    expect(erreurs).toEqual([]);
  });

test("accueil : toucher chaque petite carte la soulève", async ({
  page,
  hasTouch,
}) => {
  await page.goto("/");
  const levee = page.locator(".levee img");
  // Au point exact, sans l'attente de Playwright : c'est ainsi que le doigt manquait la carte.
  for (const carte of await page.locator(".posee").all()) {
    await carte.evaluate((e) =>
      Promise.all(e.getAnimations().map((animation) => animation.finished)),
    );
    const cadre = (await carte.boundingBox())!;
    const point = [
      cadre.x + cadre.width / 2,
      cadre.y + cadre.height / 2,
    ] as const;
    if (hasTouch) await page.touchscreen.tap(...point);
    else await page.mouse.click(...point);
    await expect(levee).toHaveAttribute(
      "src",
      (await carte.getAttribute("data-image"))!,
    );
  }
});

test("accueil : chercher son club montre sa carte", async ({ page }) => {
  await page.goto("/");
  const champ = page.getByLabel("Club, ville ou département");
  await champ.fill("tournefeuille");
  await expect(page.locator("#club li")).toHaveCount(1);
  await champ.press("Enter");
  await expect(page.locator("#fiche .nom")).toHaveText("AS Tournefeuille");
  await expect(page.locator("#fiche img")).toHaveAttribute(
    "src",
    "/cartes/as-tournefeuille.webp",
  );

  await champ.fill("zzz");
  await expect(page.locator("#fiche")).toBeHidden();
  await expect(page.getByText("Aucun club pour")).toBeVisible();
});

test("club du jour : une partie va au bout et se retrouve au retour", async ({
  page,
}) => {
  await page.goto("/jouer/club-du-jour/");
  const champ = page.getByRole("combobox");
  const fin = page.locator("#fin");
  // « rugby » propose toujours des clubs ; huit essais au plus.
  for (let essai = 1; essai <= 8 && !(await fin.isVisible()); essai++) {
    await champ.fill("rugby");
    await page.getByRole("option").first().click();
    await expect(page.locator("#essais > li")).toHaveCount(essai);
  }
  await expect(fin.getByRole("heading")).toBeVisible();
  const club = await fin.getByRole("heading").textContent();

  await page.reload();
  await expect(fin.getByRole("heading")).toHaveText(club!);
});

test("quiz : dix blasons mènent à un score", async ({ page }) => {
  await page.goto("/jouer/quiz-blasons-rugby/");
  await page.locator("[data-niveau]").first().click();
  for (let question = 0; question < 10; question++) {
    await page.locator("#reponses button").first().click();
    await page.locator("#suivant").click();
  }
  await expect(page.locator("#fin").getByRole("heading")).toHaveText(
    /^\d+ sur 10$/,
  );
});
