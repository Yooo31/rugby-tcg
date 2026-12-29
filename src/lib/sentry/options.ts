import type { ErrorEvent } from "@sentry/nextjs";

/**
 * Réglages Sentry communs au navigateur et au serveur. Offre gratuite :
 * erreurs seulement (ni traces de performance, ni enregistrement de session).
 * Aucune donnée personnelle : ni e-mail, ni adresse IP, ni cookie, ni en-tête.
 */

/** Erreurs envoyées : toutes (le quota gratuit suffit à l'échelle du jeu). */
const ERROR_SAMPLE_RATE = 1;

interface SentryEnv {
  readonly dsn: string | undefined;
  readonly environment: string | undefined;
}

/** Sentry n'est actif que si un DSN est configuré (jamais en CI ni en local par défaut). */
export function sentryOptions({ dsn, environment }: SentryEnv) {
  return {
    dsn,
    enabled: Boolean(dsn),
    environment: environment ?? "production",
    sampleRate: ERROR_SAMPLE_RATE,
    tracesSampleRate: 0,
    sendDefaultPii: false,
    beforeSend: scrubEvent,
  };
}

const withoutQuery = (url: string) => url.replace(/[?#].*$/, "");

/** Retire de l'événement tout ce qui pourrait identifier un joueur. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  const scrubbed: ErrorEvent = { ...event };
  // L'identifiant technique suffit pour regrouper les erreurs d'un joueur.
  // `ip_address: null` interdit à Sentry de déduire l'adresse IP (et la
  // localisation) à la réception : sans lui, il le fait pour le navigateur.
  scrubbed.user = {
    ...(scrubbed.user?.id ? { id: scrubbed.user.id } : {}),
    ip_address: null,
  };
  if (scrubbed.request) {
    const request = { ...scrubbed.request };
    delete request.cookies;
    delete request.headers;
    delete request.data;
    // L'adresse peut porter le jeton d'un lien reçu par e-mail.
    delete request.query_string;
    if (request.url) request.url = withoutQuery(request.url);
    scrubbed.request = request;
  }
  const next = scrubbed.contexts?.["nextjs"];
  if (typeof next?.["request_path"] === "string")
    scrubbed.contexts = {
      ...scrubbed.contexts,
      nextjs: { ...next, request_path: withoutQuery(next["request_path"]) },
    };
  // Pages ouvertes et requêtes faites avant l'erreur.
  if (scrubbed.breadcrumbs)
    scrubbed.breadcrumbs = scrubbed.breadcrumbs.map((crumb) => ({
      ...crumb,
      ...(crumb.data
        ? {
            data: Object.fromEntries(
              Object.entries(crumb.data).map(([key, value]) => [
                key,
                ["url", "from", "to"].includes(key) && typeof value === "string"
                  ? withoutQuery(value)
                  : value,
              ]),
            ),
          }
        : {}),
    }));
  return scrubbed;
}
