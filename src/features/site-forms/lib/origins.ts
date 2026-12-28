/**
 * Adresses du site public, seules à pouvoir envoyer ses formulaires depuis un
 * navigateur. `PUBLIC_SITE_ORIGINS` en ajoute (développement, tests).
 */
const SITE_ORIGINS: readonly string[] = [
  "https://rugby-tcg.fr",
  "https://www.rugby-tcg.fr",
  "https://rugby-tcg-site.vercel.app",
];

export function isSiteOrigin(
  origin: string | null,
  extra: string | undefined,
): origin is string {
  if (!origin) return false;
  const added = (extra ?? "").split(",").map((value) => value.trim());
  return SITE_ORIGINS.includes(origin) || added.includes(origin);
}
