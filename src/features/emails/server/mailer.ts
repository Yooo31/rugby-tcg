import "server-only";
import { reportProblem } from "@/lib/sentry/report";
import { emailHtml, emailText, type EmailContent } from "../lib/template";

interface Email {
  readonly to: string;
  readonly content: EmailContent;
  /** Adresse qui reçoit la réponse ; à défaut, celle de l'éditeur. */
  readonly replyTo?: string;
  readonly headers?: Readonly<Record<string, string>>;
}

/**
 * - `sent` : accepté par le service ;
 * - `refused` : adresse ou message refusé, réessayer ne changerait rien ;
 * - `failed` : rien n'est parti (clé, quota, panne), à réessayer plus tard ;
 * - `unknown` : pas de réponse, l'e-mail est peut-être parti.
 */
type SendOutcome = "sent" | "refused" | "failed" | "unknown";

/** Service d'envoi. Remplacé par une doublure dans les tests. */
export interface Mailer {
  send(email: Email): Promise<SendOutcome>;
  /** Adresses que le service n'écrit plus depuis `since` : inexistantes, ou spam signalé. */
  blockedSince(since: Date): Promise<readonly string[]>;
}

const API = "https://api.brevo.com/v3/smtp";
const SENDER = { name: "Rugby TCG", email: "bonjour@rugby-tcg.fr" };
const TIMEOUT_MS = 10_000;
const BAD_REQUEST = 400;
/** À partir de là, une passerelle a pu échouer après avoir pris l'e-mail. */
const SERVER_ERROR = 500;
/** Maximum d'adresses bloquées par page de Brevo, et de pages lues par passage. */
const BLOCKED_PAGE = 100;
const MAX_BLOCKED_PAGES = 10;

/** Envoi par Brevo (offre gratuite : 300 e-mails par jour, comptes compris). */
function createBrevoMailer(apiKey: string, contact: string): Mailer {
  const headers = {
    "api-key": apiKey,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  const problem = (step: string, detail: string) =>
    // Jamais l'adresse ni le corps de la réponse, qui peut la répéter.
    reportProblem("E-mail non envoyé", { step, detail });

  return {
    async send({ to, content, replyTo, headers: extra }) {
      try {
        const response = await fetch(`${API}/email`, {
          method: "POST",
          headers,
          signal: AbortSignal.timeout(TIMEOUT_MS),
          body: JSON.stringify({
            sender: SENDER,
            to: [{ email: to }],
            replyTo: { email: replyTo ?? contact },
            // Une saisie de visiteur peut contenir un retour à la ligne.
            subject: content.subject.replace(/\s+/g, " "),
            htmlContent: emailHtml(content),
            textContent: emailText(content),
            ...(extra ? { headers: extra } : {}),
          }),
        });
        if (response.ok) return "sent";
        problem("envoi", String(response.status));
        if (response.status >= SERVER_ERROR) return "unknown";
        return response.status === BAD_REQUEST ? "refused" : "failed";
      } catch (error) {
        problem("envoi", error instanceof Error ? error.name : "inconnue");
        return "unknown";
      }
    },

    async blockedSince(since) {
      const day = (date: Date) => date.toISOString().slice(0, 10);
      const blocked: string[] = [];
      for (let page = 0; page < MAX_BLOCKED_PAGES; page += 1) {
        const query = new URLSearchParams({
          startDate: day(since),
          endDate: day(new Date()),
          limit: String(BLOCKED_PAGE),
          offset: String(page * BLOCKED_PAGE),
        });
        const response = await fetch(`${API}/blockedContacts?${query}`, {
          headers,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!response.ok) {
          problem("adresses bloquées", String(response.status));
          break;
        }
        const { contacts = [] } = (await response.json()) as {
          contacts?: readonly { readonly email: string }[];
        };
        blocked.push(...contacts.map(({ email }) => email.toLowerCase()));
        if (contacts.length < BLOCKED_PAGE) break;
      }
      return blocked;
    },
  };
}

/** `null` sans clé (local, CI, aperçus) : rien ne part, rien ne casse. */
export function createMailer(contact: string): Mailer | null {
  const apiKey = process.env["BREVO_API_KEY"];
  return apiKey ? createBrevoMailer(apiKey, contact) : null;
}
