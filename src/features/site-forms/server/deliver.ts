import "server-only";
import { CLUB_CATALOG } from "@/data/catalog";
import { createServerRateLimiter, siteEmailData } from "@/data/server";
import { createMailer, type Mailer } from "@/features/emails/server";
import { EDITOR } from "@/features/legal/server";
import { parseAdminEmails } from "@/lib/admins";
import { LAUNCH_AT, launchDayLabel } from "@/lib/launch";
import { reportProblem } from "@/lib/sentry/report";
import {
  acknowledgementEmail,
  campaignEmail,
  confirmationEmail,
  emailLinks,
  requestAlertEmail,
  type Campaign,
} from "../lib/emails";

const PUBLIC_SITE = "https://rugby-tcg.fr";
/** E-mails aux pré-inscrits par passage de la tâche planifiée (15 minutes). */
const BATCH = 40;
/** Refus de suite qui trahissent un problème général, pas une mauvaise adresse. */
const MAX_REFUSALS_IN_A_ROW = 3;

/** Une alerte au plus toutes les dix minutes ; les demandes suivantes sont regroupées. */
const alertLimiter = createServerRateLimiter({
  limit: 1,
  windowMs: 10 * 60 * 1000,
});

const mailer = () => createMailer(EDITOR.email);
const gameUrl = () =>
  process.env["NEXT_PUBLIC_SITE_URL"] ?? "http://localhost:3000";

/** Envoie son lien de confirmation à un pré-inscrit, s'il y a droit. */
export async function sendConfirmation(email: string): Promise<void> {
  const service = mailer();
  if (!service) return;
  // Quota du jour épuisé : la tâche planifiée l'enverra demain.
  if ((await siteEmailData.budget()) <= 0) return;
  const token = await siteEmailData.claimConfirmation(email);
  if (!token) return;
  const { confirm } = emailLinks(gameUrl(), token);
  const outcome = await service.send({
    to: email,
    content: confirmationEmail(confirm),
  });
  if (outcome === "failed") await siteEmailData.releaseConfirmation(email);
}

/** Prévient l'administrateur, puis accuse réception. */
export async function sendRequestEmails(email: string): Promise<void> {
  const service = mailer();
  if (!service) return;
  await alertAdmins(service);
  if (await siteEmailData.canAcknowledge(email))
    await service.send({ to: email, content: acknowledgementEmail() });
}

async function alertAdmins(service: Mailer): Promise<void> {
  const admins = [...parseAdminEmails(process.env["ADMIN_EMAILS"])];
  if (admins.length === 0) return;
  if (!(await alertLimiter.take("site:alerte"))) return;
  const requests = await siteEmailData.claimRequestAlerts();
  const [first] = requests;
  if (!first) return;
  const content = requestAlertEmail(
    requests,
    new URL("/admin/site", gameUrl()).href,
  );
  let isDelivered = false;
  for (const to of admins) {
    const outcome = await service.send({
      to,
      content,
      ...(requests.length === 1 ? { replyTo: first.email } : {}),
    });
    isDelivered ||= outcome === "sent" || outcome === "unknown";
  }
  if (!isDelivered)
    await siteEmailData.releaseRequestAlerts(requests.map(({ id }) => id));
}

/** L'e-mail d'une campagne tel que le recevra le porteur de `token`. */
function campaignMessage(campaign: Campaign, token: string) {
  const { leave, oneClick } = emailLinks(gameUrl(), token);
  return {
    content: campaignEmail(campaign, {
      launchDay: launchDayLabel(new Date(LAUNCH_AT)),
      clubCount: CLUB_CATALOG.length,
      gameUrl: gameUrl(),
      siteUrl: PUBLIC_SITE,
      leaveHref: leave,
    }),
    // Bouton « Se désabonner » des messageries, en un clic.
    headers: {
      "List-Unsubscribe": `<${oneClick}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

/** Jeton des e-mails d'essai : il ne désinscrit personne. */
const TRIAL_TOKEN = "00000000-0000-0000-0000-000000000000";

export const campaignPreview = (campaign: Campaign) =>
  campaignMessage(campaign, TRIAL_TOKEN).content;

/** Envoie un essai à l'administrateur ; faux si rien n'est parti. */
export async function sendCampaignTrial(
  campaign: Campaign,
  to: string,
): Promise<boolean> {
  const outcome = await mailer()?.send({
    to,
    ...campaignMessage(campaign, TRIAL_TOKEN),
  });
  return outcome === "sent";
}

/**
 * Tâche planifiée : ce qui n'est pas parti tout de suite (panne, quota, clé
 * absente), puis un lot des e-mails lancés depuis l'administration. Une erreur
 * ici n'interrompt pas les notifications des joueurs.
 */
export async function deliverSiteEmails(): Promise<void> {
  const service = mailer();
  if (!service) return;
  try {
    await alertAdmins(service);
    const waiting = await siteEmailData.unsentConfirmations(BATCH);
    for (const { email } of waiting) await sendConfirmation(email);
    await deliverCampaigns(service);
  } catch (error) {
    reportProblem("E-mails du site interrompus", {
      detail: error instanceof Error ? error.name : "inconnue",
    });
  }
}

async function deliverCampaigns(service: Mailer): Promise<void> {
  const since = await siteEmailData.firstLaunch();
  if (!since) return;
  // Avant d'écrire : retirer ceux que le service ne peut ou ne doit plus joindre.
  await siteEmailData.removeBlocked(await service.blockedSince(since));

  const limit = Math.min(BATCH, await siteEmailData.budget());
  if (limit > 0) await deliverBatch(service, limit);
}

async function deliverBatch(service: Mailer, limit: number): Promise<void> {
  const refusals: Recipient[] = [];
  for (const recipient of await siteEmailData.nextRecipients(limit)) {
    const outcome = await deliverTo(service, recipient);
    // Panne ou silence du service : inutile d'insister, la suite attendra.
    if (outcome === "failed" || outcome === "unknown") return;
    if (outcome === "sent") refusals.length = 0;
    if (outcome === "refused") refusals.push(recipient);
    if (refusals.length === MAX_REFUSALS_IN_A_ROW) {
      for (const { kind, email } of refusals)
        await siteEmailData.settleSend(kind, email, null);
      return;
    }
  }
}

type Recipient = Awaited<
  ReturnType<typeof siteEmailData.nextRecipients>
>[number];

/** Écrit à une personne, une seule fois. `null` : un autre passage s'en charge. */
async function deliverTo(
  service: Mailer,
  { kind, email, token }: Recipient,
): Promise<Awaited<ReturnType<Mailer["send"]>> | null> {
  // Réservé avant l'envoi : mieux vaut un e-mail manqué que reçu deux fois.
  if (!(await siteEmailData.claimSend(kind, email))) return null;
  const outcome = await service.send({
    to: email,
    ...campaignMessage(kind, token),
  });
  // Sans réponse, l'envoi reste réservé : il est peut-être parti.
  if (outcome !== "unknown")
    await siteEmailData.settleSend(
      kind,
      email,
      outcome === "failed" ? null : outcome,
    );
  return outcome;
}
