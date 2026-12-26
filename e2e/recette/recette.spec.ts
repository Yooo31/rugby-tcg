import { expect, test, type Page } from "@playwright/test";
import { signUp, uniquePlayer } from "../helpers";
import {
  capture,
  horizontalOverflow,
  inspectScreen,
  note,
  smallTargets,
  watchConsole,
  watchCspIssues,
  watchThreeChunks,
} from "./checks";

/**
 * Recette visuelle (#99) : une capture de chaque écran, par appareil, dans
 * `recette-captures/` (ignoré par git), plus les contrôles qu'un œil rate :
 * défilement horizontal, cibles tactiles, console, CSP, three.js hors du
 * sachet, animations réduites, hors-ligne. Lancer : `pnpm recette`.
 */

/** Pages qui défilent sur la pelouse : capturées en entier. */
const SCROLLING_PAGES = [
  { path: "/boutique", name: "boutique" },
  { path: "/saison", name: "saison" },
  { path: "/vip", name: "vip" },
  { path: "/compte", name: "compte" },
  { path: "/classement", name: "classement" },
] as const;

/** Tous les écrans du jeu, pour les contrôles de largeur. */
const ALL_PATHS = [
  "/",
  "/tour",
  "/club",
  "/classeur",
  "/classeur/region-bre",
  ...SCROLLING_PAGES.map(({ path }) => path),
];

/** L'ouverture en 3D, sans carte graphique, prend son temps. */
const OPENING_TIMEOUT_MS = 30_000;
/** Durée du retournement d'une carte, laissée finir avant la capture. */
const FLIP_MS = 1000;

/** Ouvre un booster jusqu'au résumé, avec une capture à chaque étape. */
async function openBooster(page: Page, shoot: (name: string) => Promise<void>) {
  const opening = page.getByRole("dialog");
  await page.getByRole("button", { name: "Ouvrir le booster" }).click();
  const flip = opening.getByRole("button", { name: "Retourner la carte" });
  await expect(flip).toBeVisible({ timeout: OPENING_TIMEOUT_MS });
  await shoot("02-ouverture-sachet");
  await flip.click();
  await expect(opening.getByRole("article")).toHaveCount(1);
  await page.waitForTimeout(FLIP_MS);
  await shoot("03-revelation-carte");
  const summary = page.getByRole("dialog", { name: "Résumé du booster" });
  const next = opening.getByRole("button", {
    name: /Carte suivante|Voir le résumé/,
  });
  // Un toucher pendant le retournement est ignoré : on insiste.
  await expect(async () => {
    if (await summary.isVisible()) return;
    await next.click({ timeout: 1000 });
    await expect(summary).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: OPENING_TIMEOUT_MS });
  await shoot("04-resume-booster");
}

test("recette : chaque écran, capturé et contrôlé", async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  const errors = watchConsole(page);
  const cspIssues = await watchCspIssues(page);
  const threeChunks = watchThreeChunks(page);
  const shoot = async (name: string, fullPage = false) => {
    await capture(page, testInfo, name, { fullPage });
    await inspectScreen(page, testInfo, name);
  };

  await signUp(page, uniquePlayer("Recette"));
  await expect(
    page.getByRole("heading", { name: /boosters? à ouvrir/ }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shoot("01-boosters");

  // Panneaux de l'écran Boosters.
  await page.getByRole("button", { name: /^Récompenses/ }).click();
  await expect(page.getByRole("dialog", { name: "Récompenses" })).toBeVisible();
  await shoot("05-panneau-recompenses");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Missions/ }).click();
  await expect(
    page.getByRole("dialog", { name: "Missions du jour" }),
  ).toBeVisible();
  await shoot("06-panneau-missions");
  await page.keyboard.press("Escape");

  await openBooster(page, shoot);

  // Les cartes rejoignent leur région sur Le Tour.
  await page.getByRole("button", { name: "Ranger dans leur région" }).click();
  await expect(page).toHaveURL(/\/tour$/);
  await expect(
    page.getByRole("status").filter({ hasText: /cartes rangées/ }),
  ).toBeAttached({ timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  // L'arrivée de la carte d'une région touchée par le tirage peut avoir terminé
  // un album : la fête se ferme d'abord.
  const feast = page.getByRole("dialog");
  if (await feast.isVisible()) await page.keyboard.press("Escape");
  await shoot("07-tour-france");
  await page.getByRole("button", { name: /^Bretagne, / }).click();
  await expect(page.getByRole("region", { name: "Bretagne" })).toBeVisible();
  await shoot("08-tour-region");
  await page.keyboard.press("Escape");

  await page.goto("/club");
  await page.waitForLoadState("networkidle");
  await shoot("09-mon-club");

  await page.goto("/classeur");
  await page.waitForLoadState("networkidle");
  await shoot("10-classeur");
  await page
    .getByRole("button", { name: /, carte / })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await shoot("11-fiche-carte");
  await page.keyboard.press("Escape");

  await page.goto("/classeur/region-bre");
  await page.waitForLoadState("networkidle");
  await shoot("12-classeur-album");

  for (const [index, { path, name }] of SCROLLING_PAGES.entries()) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await shoot(`${13 + index}-${name}`, true);
  }

  expect(errors, "console").toEqual([]);
  expect(cspIssues, "CSP").toEqual([]);
  // Seul l'écran Boosters, où vit le sachet, charge la 3D.
  expect(threeChunks.length, "three.js chargé").toBeLessThanOrEqual(1);
});

test("three.js n'est chargé que sur l'écran du sachet", async ({ page }) => {
  await signUp(page, uniquePlayer("Leger"));
  // Entrer par une autre page que les boosters, sans y repasser.
  const threeChunks = watchThreeChunks(page);
  for (const path of ALL_PATHS.filter((path) => path !== "/")) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(threeChunks).toEqual([]);
});

test("petits téléphones : 360×600 et 390×844", async ({
  page,
  isMobile,
}, testInfo) => {
  test.skip(!isMobile, "Largeurs de téléphone seulement.");
  test.setTimeout(180_000);
  await signUp(page, uniquePlayer("Etroit"));
  for (const viewport of [
    { width: 360, height: 600 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    const size = `${viewport.width}x${viewport.height}`;
    for (const path of ALL_PATHS) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const name = `${size}${path === "/" ? "/boosters" : path}`;
      expect(await horizontalOverflow(page), name).toBe(0);
      for (const target of await smallTargets(page))
        note(testInfo, "cible < 44 px", `${name} : ${target}`);
    }
    await page.goto("/");
    await capture(page, testInfo, `petit-${size}-boosters`);
  }
});

/** Animations encore en cours après la première image (CSS, Web Animations). */
function runningAnimations(page: Page) {
  return page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) => {
        const timing = animation.effect?.getComputedTiming();
        const duration = Number(timing?.duration ?? 0);
        return (
          animation.playState === "running" &&
          (duration > 1 || timing?.iterations === Infinity)
        );
      })
      .map((animation) => {
        const target = (animation.effect as KeyframeEffect | null)?.target;
        const label =
          animation instanceof CSSAnimation
            ? animation.animationName
            : animation instanceof CSSTransition
              ? `transition ${animation.transitionProperty}`
              : "web-animation";
        return `${label} sur ${target?.className.toString().slice(0, 60) ?? "?"}`;
      }),
  );
}

test.describe("animations réduites", () => {
  test.use({ reducedMotion: "reduce" });

  test("plus rien ne tourne en boucle", async ({ page }, testInfo) => {
    await signUp(page, uniquePlayer("Calme"));
    for (const path of ["/", "/tour", "/club", "/classeur"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      // Laisser passer l'entrée de l'écran.
      await page.waitForTimeout(1000);
      for (const running of await runningAnimations(page))
        note(testInfo, "animation", `${path} : ${running}`);
      expect(await runningAnimations(page), path).toEqual([]);
    }
  });
});

test("hors ligne : page de secours lisible", async ({
  page,
  context,
}, testInfo) => {
  await signUp(page, uniquePlayer("Avion"));
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Le service worker ne contrôle la page qu'après un rechargement.
  await page.reload();
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);

  // Navigation dans l'application : l'écran déjà chargé ne doit pas se briser.
  await page
    .getByRole("navigation", { name: "Navigation principale" })
    .getByRole("link", { name: "Le Tour" })
    .click();
  // Pas de « Carton rouge » (erreur signalée) : un écran « Hors-jeu ».
  await expect(page.getByRole("heading", { name: "Hors-jeu" })).toBeVisible();
  await capture(page, testInfo, "hors-ligne-navigation");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Hors-jeu" })).toBeVisible();
  await capture(page, testInfo, "hors-ligne-rechargement");
  await context.setOffline(false);
});
