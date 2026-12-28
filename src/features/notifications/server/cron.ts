import "server-only";
import { accountData, notificationData } from "@/data/server";
import { monitorCron, NOTIFICATIONS_MONITOR } from "@/lib/sentry/monitor";
import { isCronAuthorized } from "../lib/cron-auth";

/**
 * Tâche planifiée (toutes les 15 minutes) : envoie les notifications dues et
 * supprime les comptes inactifs.
 * Protégée par `CRON_SECRET` (en-tête `Authorization: Bearer …`).
 * Surveillée par Sentry Crons après l'autorisation : un appel refusé (secret
 * faux) ne compte pas comme un passage, et finit par une alerte « manqué ».
 */
export async function notificationsCronResponse(
  request: Request,
): Promise<Response> {
  if (
    !isCronAuthorized(
      request.headers.get("authorization"),
      process.env["CRON_SECRET"],
    )
  )
    return new Response("Non autorisé.", { status: 401 });

  return monitorCron(NOTIFICATIONS_MONITOR, async () => {
    // La même tâche applique la durée de conservation des comptes inactifs.
    const deletedAccounts = await accountData.deleteInactive();
    const run = await notificationData.sendDue();
    if (!run)
      return Response.json(
        { error: "Clés de notification (VAPID) absentes." },
        { status: 503 },
      );
    return Response.json({ ...run, deletedAccounts });
  });
}
