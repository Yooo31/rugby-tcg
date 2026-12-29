/**
 * Mesure d'audience du jeu et du site public (Google Analytics), seulement
 * avec l'accord du visiteur : rien n'est chargé ni déposé avant. Module sans
 * React ni Next, le site public (`site/`) l'utilise aussi.
 */

/** Identifiant de mesure Google. Public par nature : il part dans le navigateur. */
export const GA_ID: string = "G-40HEDWXT92";

/** Le jeu et le site partagent ce domaine, donc le choix du visiteur. */
const MEASURED_DOMAIN = "rugby-tcg.fr";

const COOKIE_NAME = "mesure";
const DAY_SECONDS = 24 * 60 * 60;
/** La CNIL recommande de redemander au bout de six mois. */
const CHOICE_MAX_AGE = 182 * DAY_SECONDS;

export type MeasureChoice = "granted" | "denied";

/** Ni en local ni sur les aperçus Vercel : ces visites fausseraient les chiffres. */
export function isMeasured(hostname: string, id = GA_ID): boolean {
  return (
    id !== "" &&
    (hostname === MEASURED_DOMAIN || hostname.endsWith(`.${MEASURED_DOMAIN}`))
  );
}

/** « granted.1798550000 » : le choix, et sa date en secondes. */
function readCookie(cookies: string) {
  const [choice, madeAt] =
    cookies
      .split("; ")
      .find((cookie) => cookie.startsWith(`${COOKIE_NAME}=`))
      ?.slice(COOKIE_NAME.length + 1)
      .split(".") ?? [];
  if (choice !== "granted" && choice !== "denied") return null;
  return { choice, madeAt: Number(madeAt) } as const;
}

export const readChoice = (cookies: string): MeasureChoice | null =>
  readCookie(cookies)?.choice ?? null;

const nowInSeconds = () => Math.floor(Date.now() / 1000);

/** Le cookie qui garde le choix, valable sur le jeu comme sur le site. */
export function choiceCookie(
  choice: MeasureChoice,
  madeAt = nowInSeconds(),
  now = madeAt,
): string {
  const remaining = Math.max(0, madeAt + CHOICE_MAX_AGE - now);
  return `${COOKIE_NAME}=${choice}.${madeAt}; domain=${MEASURED_DOMAIN}; path=/; max-age=${remaining}; samesite=lax; secure`;
}

/**
 * Safari oublie au bout de sept jours un cookie posé par une page : le réécrire
 * à chaque visite le garde, sans dépasser six mois depuis le choix.
 */
export function renewChoice(now = nowInSeconds()): void {
  const kept = readCookie(document.cookie);
  if (kept && Number.isFinite(kept.madeAt))
    document.cookie = choiceCookie(kept.choice, kept.madeAt, now);
}

/**
 * L'adresse envoyée à Google : la page et la provenance (`utm_…`), rien
 * d'autre. Un code de parrainage ou une référence de paiement n'ont pas à partir.
 */
export function measuredUrl(href: string): string {
  const url = new URL(href);
  const kept = [...url.searchParams].filter(([name]) =>
    name.startsWith("utm_"),
  );
  url.search = new URLSearchParams(kept).toString();
  url.hash = "";
  return url.href;
}

type MeasureWindow = Window & {
  dataLayer?: unknown[];
} & Record<`ga-disable-${string}`, boolean | undefined>;

const measureWindow = () => window as unknown as MeasureWindow;

/** File d'attente de Google : son script y lit des `arguments`, pas des tableaux. */
const gtag = function () {
  const target = measureWindow();
  target.dataLayer ??= [];
  // eslint-disable-next-line prefer-rest-params -- forme exigée par gtag.js
  target.dataLayer.push(arguments);
} as (...command: unknown[]) => void;

let isLoaded = false;

function setPaused(isPaused: boolean, id: string): void {
  measureWindow()[`ga-disable-${id}`] = isPaused;
}

/** Suspend l'envoi sans rien effacer : pages de l'équipe. */
export const pauseMeasure = (id = GA_ID): void => setPaused(true, id);

/** Charge Google Analytics, une fois l'accord donné. Sans effet s'il l'est déjà. */
export function startMeasure(id = GA_ID): void {
  setPaused(false, id);
  if (isLoaded) return;
  isLoaded = true;
  // Aucun usage publicitaire, même avec l'accord : on ne le demande pas.
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "granted",
  });
  gtag("js", new Date());
  gtag("config", id, {
    // Les pages sont envoyées par `trackPage`, avec une adresse nettoyée.
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: MEASURED_DOMAIN,
    cookie_expires: CHOICE_MAX_AGE,
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.append(script);
}

/** Retrait de l'accord : plus rien ne part, et les traceurs déposés s'effacent. */
export function stopMeasure(id = GA_ID): void {
  setPaused(true, id);
  for (const cookie of document.cookie.split("; ")) {
    const name = cookie.split("=")[0] ?? "";
    if (name === "_ga" || name.startsWith("_ga_"))
      document.cookie = `${name}=; domain=${MEASURED_DOMAIN}; path=/; max-age=0`;
  }
}

/** L'accord tient-il encore ? Il a pu être retiré dans un autre onglet. */
function isStillGranted(id: string): boolean {
  if (!isLoaded) return false;
  if (readChoice(document.cookie) === "granted") return true;
  stopMeasure(id);
  return false;
}

/** Page vue. À appeler à chaque changement de page, après `startMeasure`. */
export function trackPage(id = GA_ID): void {
  if (!isStillGranted(id)) return;
  // `set` : aussi pour les événements que Google envoie de lui-même ensuite.
  gtag("set", {
    page_location: measuredUrl(window.location.href),
    page_referrer: document.referrer && measuredUrl(document.referrer),
  });
  gtag("event", "page_view");
}

/** Fait marquant ; ignoré tant que le visiteur n'a pas accepté la mesure. */
export function trackEvent(name: string, id = GA_ID): void {
  if (isStillGranted(id)) gtag("event", name);
}
