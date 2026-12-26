import * as Sentry from "@sentry/nextjs";

/** Détails d'un problème : des références techniques, jamais une donnée personnelle. */
type ProblemDetails = Readonly<Record<string, string>>;

/**
 * Signale un problème qui demande un geste humain (paiement à rembourser à la
 * main…) sans lever d'erreur. Le journal de Vercel ne le garde qu'une heure :
 * il part aussi à Sentry (30 jours, alerte par e-mail). Le message reste fixe
 * pour que Sentry regroupe les cas ; ce qui varie va dans `details`.
 */
export function reportProblem(message: string, details: ProblemDetails = {}) {
  console.error(message, details);
  Sentry.captureMessage(message, { level: "error", extra: details });
}
