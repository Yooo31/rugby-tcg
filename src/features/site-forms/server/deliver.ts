import "server-only";
import { CLUB_CATALOG } from "@/data/catalog";
import { siteEmailData } from "@/data/server";
import { createMailer, type Mailer } from "@/features/emails/server";
import { EDITOR } from "@/features/legal/server";
import { parseAdminEmails } from "@/lib/admins";
import { LAUNCH_AT, launchDayLabel } from "@/lib/launch";
import { reportProblem } from "@/lib/sentry/report";
import {
  acknowledgementEmail,
  briefAlertEmail,
  campaignEmail,
  confirmationEmail,
  emailLinks,
  requestAlertEmail,
  type Campaign,
} from "../lib/emails";

const PUBLIC_SITE = "https://rugby-tcg.fr";
/** E-mails de chaque sorte par passage de la tâche planifiée (15 minutes). */
const BATCH = 40;
/** Au-delà, le passage s'arrête : l'appel de la tâche planifiée attend 60 secondes. */
const MAX_RUN_MS = 35_000;
/** Refus de suite qui trahissent un problème général, pas une mauvaise adresse. */
const MAX_REFUSALS_IN_A_ROW = 3;

type Outcome = Awaited<ReturnType<Mailer["send"]>>;

const mailer = () => createMailer(EDITOR.email);
const gameUrl = () =>
  process.env["NEXT_PUBLIC_SITE_URL"] ?? "http://localhost:3000";

/** Envoie son lien de confirmation à un pré-inscrit, s'il y a droit. */
export async function sendConfirmation(email: string): Promise<void> {
  const service = mailer();
  if (!service) return;
  // Quota du jour épuisé : la tâche planifiée l'enverra demain.
  const { confirmations } = await siteEmailData.budget();
  if (confirmations > 0) await confirmTo(service, email);
}

async function confirmTo(
  service: Mailer,
  email: string,
): Promise<Outcome | null> {
  const token = await siteEmailData.claimConfirmation(email);
  if (!token) return null;
  const { confirm } = emailLinks(gameUrl(), token);
  const outcome = await service.send({
    to: email,
    content: confirmationEmail(confirm),
  });
  // Un lien reçu deux fois ne gêne personne ; jamais reçu, l'inscrit est perdu.
  if (outcome === "failed" || outcome === "unknown")
    await siteEmailData.releaseConfirmation(email, outcome === "unknown");
  return outcome;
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
  const requests = await siteEmailData.claimRequestAlerts();
  const [first] = requests;
  if (!first) return;
  const adminHref = new URL("/admin/site", gameUrl()).href;
  const content = requestAlertEmail(requests, adminHref);
  const reply = requests.length === 1 ? { replyTo: first.email } : {};
  let isDelivered = false;
  for (const to of admins) {
    let outcome = await service.send({ to, content, ...reply });
    if (outcome === "refused")
      outcome = await service.send({ to, content: briefAlertEmail(adminHref) });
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
  const deadline = Date.now() + MAX_RUN_MS;
  try {
    await alertAdmins(service);
    // Les e-mails lancés d'abord : une vague d'inscriptions ne les retarde pas.
    const isUp = await deliverCampaigns(service, deadline);
    if (isUp) await deliverConfirmations(service, deadline);
  } catch (error) {
    reportProblem("E-mails du site interrompus", {
      detail: error instanceof Error ? error.name : "inconnue",
    });
  }
}

async function deliverConfirmations(
  service: Mailer,
  deadline: number,
): Promise<void> {
  const { confirmations } = await siteEmailData.budget();
  const limit = Math.min(BATCH, confirmations);
  if (limit === 0) return;
  await deliverBatch(await siteEmailData.unsentConfirmations(limit), deadline, {
    send: ({ email }) => confirmTo(service, email),
    release: ({ email }) => siteEmailData.releaseConfirmation(email, false),
  });
}

type Recipient = Awaited<
  ReturnType<typeof siteEmailData.nextRecipients>
>[number];

/** Faux si le service ne répond plus : inutile de lui confier la suite. */
async function deliverCampaigns(
  service: Mailer,
  deadline: number,
): Promise<boolean> {
  const since = await siteEmailData.firstLaunch();
  if (!since) return true;
  // Avant d'écrire : retirer ceux que le service ne peut ou ne doit plus joindre.
  await siteEmailData.removeBlocked(await service.blockedSince(since));

  const { campaigns } = await siteEmailData.budget();
  const limit = Math.min(BATCH, campaigns);
  if (limit === 0) return true;
  return deliverBatch(await siteEmailData.nextRecipients(limit), deadline, {
    send: (recipient) => campaignTo(service, recipient),
    release: ({ kind, email }) => siteEmailData.settleSend(kind, email, null),
  });
}

/** Écrit à une personne, une seule fois. `null` : un autre passage s'en charge. */
async function campaignTo(
  service: Mailer,
  { kind, email, token }: Recipient,
): Promise<Outcome | null> {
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

/**
 * Envoie l'un après l'autre, jusqu'à l'échéance. S'arrête à la première panne,
 * ou à trois refus de suite, qui sont alors rendus : le problème vient de nous.
 */
async function deliverBatch<T>(
  recipients: readonly T[],
  deadline: number,
  {
    send,
    release,
  }: {
    readonly send: (recipient: T) => Promise<Outcome | null>;
    readonly release: (recipient: T) => Promise<void>;
  },
): Promise<boolean> {
  const refusals: T[] = [];
  for (const recipient of recipients) {
    if (Date.now() >= deadline) return true;
    const outcome = await send(recipient);
    if (outcome === "failed" || outcome === "unknown") return false;
    if (outcome === "sent") refusals.length = 0;
    if (outcome === "refused") refusals.push(recipient);
    if (refusals.length === MAX_REFUSALS_IN_A_ROW) {
      for (const refused of refusals) await release(refused);
      return false;
    }
  }
  return true;
}
