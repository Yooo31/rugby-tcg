import "server-only";
import { accountData, notificationData, siteData } from "@/data/server";
import { deliverSiteEmails } from "@/features/site-forms/server";
import { monitorCron, NOTIFICATIONS_MONITOR } from "@/lib/sentry/monitor";
import { isCronAuthorized } from "../lib/cron-auth";

/**
 * Tâche planifiée (toutes les 15 minutes) : envoie les notifications dues et
 * les e-mails du site en attente, supprime les comptes inactifs et les vieilles
 * demandes du site.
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
    // La même tâche applique la durée de conservation des comptes inactifs
    // et des formulaires du site.
    const deletedAccounts = await accountData.deleteInactive();
    const run = await notificationData.sendDue();
    await siteData.purge();
    await deliverSiteEmails();
    if (!run)
      return Response.json(
        { error: "Clés de notification (VAPID) absentes." },
        { status: 503 },
      );
    return Response.json({ ...run, deletedAccounts });
  });
}
