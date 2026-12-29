/**
 * Provenance d'un visiteur : le nom porté par le lien qui l'a amené
 * (`?utm_source=tiktok`). Elle passe d'une page à l'autre dans l'adresse
 * seulement, jamais par un cookie ni un stockage : aucun accord à demander.
 * Module partagé avec le site public (`site/`).
 */

/** Dans un lien partagé, le nom que les outils de mesure connaissent. */
// fallow-ignore-next-line unused-export -- lu par le site (`site/`)
export const CAMPAIGN_PARAM = "utm_source";
/**
 * Entre nos propres pages, un nom à nous : un `utm_source` interne ferait
 * croire à Google Analytics qu'une nouvelle visite commence.
 */
export const SOURCE_PARAM = "via";

/** Même forme en base (contraintes `waitlist_source_check`, `players_source_check`). */
const SOURCE_PATTERN = /^[a-z0-9_.-]{1,40}$/;

/** La provenance si elle a la forme attendue, sinon `null`. Vient du visiteur : jamais crue sur parole. */
export function cleanSource(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const source = value.trim().toLowerCase();
  return SOURCE_PATTERN.test(source) ? source : null;
}

export const sourceOf = (params: URLSearchParams): string | null =>
  cleanSource(params.get(CAMPAIGN_PARAM)) ??
  cleanSource(params.get(SOURCE_PARAM));

/** Le même lien, qui garde la provenance. */
export function withSource(href: string, source: string): string {
  const url = new URL(href);
  url.searchParams.set(SOURCE_PARAM, source);
  return url.href;
}
