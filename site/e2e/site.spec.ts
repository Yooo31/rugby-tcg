import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { lancement, SORTIE } from "../src/lib/lancement";

/** Même calcul qu'à la construction : ces tests restent justes le jour de la sortie. */
const ouvert =
  lancement(process.env["LAUNCH_AT"] ?? SORTIE, new Date()).etat === "ouvert";

const PAGES = [
  "/",
  "/jouer/",
  "/jouer/club-du-jour/",
  "/jouer/quiz-blasons-rugby/",
  "/clubs/",
  "/clubs/chiffres/",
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
  await champ.fill("colomiers");
  await expect(page.locator("#club li")).toHaveCount(1);
  await champ.press("Enter");
  await expect(page.locator("#fiche .nom")).toHaveText("Colomiers Rugby");
  await expect(page.locator("#fiche img")).toHaveAttribute(
    "src",
    "/cartes/colomiers-rugby.webp",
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

test("jeu ouvert : l'accueil y mène, sans pré-inscription", async ({
  page,
}) => {
  test.skip(!ouvert, "Le jeu n'est pas encore ouvert.");
  await page.goto("/");
  await expect(page.locator("#sortie form")).toHaveCount(0);
  for (const lien of await page
    .getByRole("link", { name: "Ouvrir un booster" })
    .all())
    await expect(lien).toHaveAttribute("href", /^https:\/\/app\.rugby-tcg\.fr/);
});

test("pré-inscription : explique une erreur, puis confirme", async ({
  page,
}) => {
  test.skip(ouvert, "Le jeu est ouvert.");
  let envoye = "";
  // Le jeu est remplacé : sa route a ses propres tests.
  await page.route("**/api/site/pre-inscription", (route) => {
    envoye = route.request().postData() ?? "";
    return route.fulfill({
      json: { ok: true },
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  });
  // Arrivé par un lien partagé, le visiteur passe par une autre page : sa
  // provenance le suit dans l'adresse.
  await page.goto("/questions/?utm_source=TikTok");
  await page.getByRole("link", { name: "Rugby TCG" }).first().click();
  await expect(page).toHaveURL("/?via=tiktok");
  const bouton = page
    .locator("#sortie")
    .getByRole("button", { name: "Me prévenir" });
  await bouton.click();
  await expect(page.locator("#email-erreur")).not.toBeEmpty();
  await expect(page.getByLabel("Votre e-mail")).toBeFocused();
  expect(envoye).toBe("");

  await page.getByLabel("Votre e-mail").fill("lea@test.fr");
  await page.getByLabel(/^J’ai 15 ans/).check();
  await bouton.click();
  await expect(page.getByText("Regardez votre boîte mail")).toBeFocused();
  expect(envoye).toContain("email=lea%40test.fr&consent=on");
  expect(envoye).toContain("source=tiktok");
});

test("demandes : une panne ou un refus garde la saisie", async ({ page }) => {
  await page.goto("/espace-clubs/");
  await page.getByLabel("Votre demande").selectOption("correction");
  await page.getByLabel("Votre club").fill("Colomiers Rugby");
  await page.getByLabel("Votre nom").fill("Léa Martin");
  await page.getByLabel("Votre fonction au club").fill("Présidente");
  await page.getByLabel("E-mail officiel du club").fill("club@test.fr");
  const envoyer = page.getByRole("button", { name: "Envoyer" });

  await page.route("**/api/site/demande", (route) => route.abort());
  await envoyer.click();
  await expect(page.getByRole("alert")).toContainText("n’a pas abouti");

  await page.unroute("**/api/site/demande");
  await page.route("**/api/site/demande", (route) =>
    route.fulfill({
      status: 400,
      json: { error: "fields", fields: { message: "Dites-nous." } },
      headers: { "Access-Control-Allow-Origin": "*" },
    }),
  );
  await envoyer.click();
  await expect(page.locator("#message-erreur")).toHaveText("Dites-nous.");
  await expect(page.getByLabel("Votre club")).toHaveValue("Colomiers Rugby");
});

test("chaque icône déclarée existe, et /favicon.ico aussi", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const icons = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")!));
  expect(icons).toContain("/favicon.ico");
  for (const icon of icons) {
    const response = await request.get(icon);
    expect(response.status(), icon).toBe(200);
    expect(response.headers()["content-type"], icon).toMatch(/^image\//);
  }
});
