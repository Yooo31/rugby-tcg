import * as Sentry from "@sentry/nextjs";

/**
 * Surveillance d'une tâche planifiée par Sentry Crons. Chaque passage
 * s'annonce (`in_progress`) puis se conclut (`ok` ou `error`) : Sentry ouvre
 * une alerte si un passage échoue, mais aussi s'il n'arrive pas du tout
 * (site injoignable, base en pause, tâche pg_cron arrêtée, secret faux).
 */

/** Attente maximale de l'envoi à Sentry avant de répondre (sans serveur). */
const FLUSH_TIMEOUT_MS = 2000;
const MS_PER_SECOND = 1000;

/** Réglages du moniteur, créé ou mis à jour par Sentry au premier passage. */
type CronMonitorConfig = Parameters<typeof Sentry.captureCheckIn>[1];

/** Tâche des notifications : appelée par pg_cron toutes les 15 minutes (UTC). */
export const NOTIFICATIONS_MONITOR = {
  slug: "notifications",
  config: {
    schedule: { type: "crontab", value: "*/15 * * * *" },
    timezone: "Etc/UTC",
    // Minutes de retard tolérées avant de compter un passage manqué.
    checkinMargin: 5,
    // Minutes au-delà desquelles un passage commencé compte comme échoué.
    maxRuntime: 5,
    // Deux échecs de suite (30 minutes) avant d'alerter : un raté isolé
    // (déploiement en cours, redémarrage à froid) ne réveille personne.
    failureIssueThreshold: 2,
    recoveryThreshold: 1,
  },
} as const satisfies {
  readonly slug: string;
  readonly config: CronMonitorConfig;
};

/**
 * Exécute `run` sous la surveillance du moniteur `slug`. Une réponse autre
 * que 2xx ou une erreur levée concluent le passage en échec ; l'erreur est
 * relancée telle quelle (Next la remonte aussi à Sentry). Sans DSN, Sentry est
 * éteint et rien n'est envoyé.
 */
export async function monitorCron(
  monitor: { readonly slug: string; readonly config: CronMonitorConfig },
  run: () => Promise<Response>,
): Promise<Response> {
  const monitorSlug = monitor.slug;
  const checkInId = Sentry.captureCheckIn(
    { monitorSlug, status: "in_progress" },
    monitor.config,
  );
  const startedAt = Date.now();
  const finish = (status: "ok" | "error") =>
    Sentry.captureCheckIn(
      {
        checkInId,
        monitorSlug,
        status,
        duration: (Date.now() - startedAt) / MS_PER_SECOND,
      },
      monitor.config,
    );
  try {
    const response = await run();
    finish(response.ok ? "ok" : "error");
    return response;
  } catch (error) {
    finish("error");
    throw error;
  } finally {
    // Sur un hébergement sans serveur, l'envoi doit partir avant la réponse.
    await Sentry.flush(FLUSH_TIMEOUT_MS);
  }
}
