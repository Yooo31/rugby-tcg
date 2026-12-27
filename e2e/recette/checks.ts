import { expect, type Page, type TestInfo } from "@playwright/test";

/** Cible tactile minimale (CLAUDE.md, « Accessibilité et mobile »). */
const MIN_TARGET_PX = 44;

/** Dossier des captures : ignoré par git, régénéré à chaque recette. */
const CAPTURES_DIR = "recette-captures";

/**
 * Erreurs de console, erreurs non rattrapées et blocages de la politique de
 * sécurité du contenu (Chromium les écrit en console : « Refused to … »).
 */
export function watchConsole(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

/**
 * Blocages de la CSP que la console ne montre pas (un `eval` essayé dans un
 * `try`, par exemple) : Chromium les remonte comme « problèmes » (DevTools).
 */
export async function watchCspIssues(page: Page): Promise<string[]> {
  const issues: string[] = [];
  const devtools = await page.context().newCDPSession(page);
  devtools.on("Audits.issueAdded", ({ issue }) => {
    const details = issue.details.contentSecurityPolicyIssueDetails;
    if (!details) return;
    issues.push(
      `${details.violatedDirective} (${details.contentSecurityPolicyViolationType}) ${details.sourceCodeLocation?.url ?? details.blockedURL ?? ""}`,
    );
  });
  await devtools.send("Audits.enable");
  return issues;
}

/** Fichiers JavaScript de three.js demandés par le navigateur. */
export function watchThreeChunks(page: Page): string[] {
  const urls: string[] = [];
  page.on("response", async (response) => {
    const url = response.url();
    if (!url.includes("/_next/static/chunks/") || !url.endsWith(".js")) return;
    const body = await response.text().catch(() => "");
    if (body.includes("WebGLRenderer")) urls.push(url);
  });
  return urls;
}

/** Capture rangée par appareil : `recette-captures/<projet>/<nom>.png`. */
export async function capture(
  page: Page,
  testInfo: TestInfo,
  name: string,
  options: { readonly fullPage?: boolean } = {},
) {
  // Un écran encore en chargement (squelette de GameGate) ne dit rien.
  await expect(page.getByLabel("Chargement", { exact: true })).toHaveCount(0);
  await page.screenshot({
    path: `${CAPTURES_DIR}/${testInfo.project.name}/${name}.png`,
    fullPage: options.fullPage ?? false,
    animations: "disabled",
  });
}

/** La page défile-t-elle à l'horizontale ? (écart en pixels, 0 attendu). */
export function horizontalOverflow(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
}

/**
 * Commandes visibles de moins de 44 px dans un sens. Un lien au fil d'un
 * paragraphe en est exempté (WCAG 2.5.8 : la cible en ligne suit le texte).
 */
export function smallTargets(page: Page, minimum = MIN_TARGET_PX) {
  return page.evaluate((min) => {
    const selector =
      'a[href], button, [role="button"], [role="tab"], input:not([type="hidden"]), select, summary';
    /** Caché, lien au fil du texte : rien à toucher du doigt. */
    const isExempt = (element: HTMLElement) =>
      element.closest('[aria-hidden="true"], [inert]') !== null ||
      (element.tagName === "A" && element.closest("p, li > span") !== null);
    /** Visible à l'écran (pas sr-only, ni plus bas dans la page). */
    const isOnScreen = (element: HTMLElement, box: DOMRect) => {
      const style = getComputedStyle(element);
      return (
        box.width > 1 &&
        box.height > 1 &&
        style.visibility !== "hidden" &&
        box.bottom >= 0 &&
        box.top <= window.innerHeight
      );
    };
    const describe = (element: HTMLElement, box: DOMRect) => {
      const text = element.textContent?.trim().replace(/\s+/g, " ") ?? "";
      const name = element.getAttribute("aria-label") ?? text.slice(0, 40);
      const size = `${Math.round(box.width)}×${Math.round(box.height)}`;
      return `${element.tagName.toLowerCase()} « ${name} » ${size}`;
    };
    return [...document.querySelectorAll<HTMLElement>(selector)]
      .filter((element) => !isExempt(element))
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      .filter(({ element, box }) => isOnScreen(element, box))
      .filter(({ box }) => box.width < min || box.height < min)
      .map(({ element, box }) => describe(element, box));
  }, minimum);
}

/** Note un constat dans le rapport Playwright, sans faire échouer la recette. */
export function note(testInfo: TestInfo, type: string, description: string) {
  testInfo.annotations.push({ type, description });
}

/** Contrôles communs à chaque écran : pas de défilement horizontal, cibles notées. */
export async function inspectScreen(
  page: Page,
  testInfo: TestInfo,
  name: string,
) {
  expect(
    await horizontalOverflow(page),
    `${name} : défilement horizontal`,
  ).toBe(0);
  for (const target of await smallTargets(page))
    note(testInfo, "cible < 44 px", `${name} : ${target}`);
}
