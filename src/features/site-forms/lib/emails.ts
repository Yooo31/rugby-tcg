import type { EmailContent } from "@/features/emails";
import { SOURCE_PARAM } from "@/lib/source";
import { CLUB_TOPICS, type ClubTopic } from "./schemas";

/** Textes des e-mails liés au site public. Aucun ne reprend la saisie d'un visiteur, sauf l'alerte à l'administrateur. */

/** Un nom que Sentry masque d'office. */
const TOKEN_PARAM = "token";
const SIGNATURE = "Rugby TCG, jeu indépendant édité par Yoan Martins.";

/** Adresses portées par les e-mails : pages du jeu, et désinscription en un clic. */
export function emailLinks(gameUrl: string, token: string) {
  const link = (path: string) => {
    const url = new URL(path, gameUrl);
    url.searchParams.set(TOKEN_PARAM, token);
    return url.href;
  };
  return {
    confirm: link("/pre-inscription/confirmer"),
    leave: link("/pre-inscription/quitter"),
    /** Appelée par la messagerie elle-même (RFC 8058). */
    oneClick: link("/api/site/desinscription"),
  };
}

export function confirmationEmail(confirmHref: string): EmailContent {
  return {
    subject: "Confirmez votre pré-inscription à Rugby TCG",
    preview: "Un clic, et nous vous prévenons de la sortie du jeu.",
    title: "Confirmez votre adresse",
    paragraphs: [
      "Vous avez demandé à être prévenu de la sortie de Rugby TCG, le jeu de cartes à collectionner sur les clubs de rugby français.",
      "Confirmez que cette adresse est bien la vôtre. Sans cela, nous ne vous écrirons pas.",
    ],
    button: { label: "Confirmer mon adresse", href: confirmHref },
    footer: [
      "Ce lien est valable sept jours. Vous n’avez rien demandé ? Ignorez cet e-mail : votre adresse sera effacée.",
      SIGNATURE,
    ],
  };
}

export function acknowledgementEmail(): EmailContent {
  return {
    subject: "Nous avons bien reçu votre message",
    preview: "Une réponse vous parviendra à cette adresse.",
    title: "Message bien reçu",
    paragraphs: [
      "Bonjour,",
      "Votre message envoyé depuis rugby-tcg.fr est bien arrivé. Je le lis moi-même et je vous réponds à cette adresse.",
      "Yoan Martins",
    ],
    footer: [
      "Vous n’avez rien envoyé ? Quelqu’un s’est trompé d’adresse : ignorez cet e-mail.",
      SIGNATURE,
    ],
  };
}

interface SiteRequest {
  readonly kind: string;
  readonly organisation: string;
  readonly name: string;
  readonly role: string | null;
  readonly topic: string | null;
  readonly email: string;
  readonly message: string;
}

const kindLabel = (kind: string) => (kind === "club" ? "Club" : "Partenaire");

/** Alerte sans rien de la saisie : quand le service refuse la version complète. */
export const briefAlertEmail = (adminHref: string): EmailContent => ({
  subject: "Nouvelle demande depuis le site",
  preview: "Elle vous attend dans l’administration.",
  title: "Nouvelle demande",
  paragraphs: ["Ouvrez l’administration pour la lire."],
  button: { label: "Ouvrir les demandes", href: adminHref },
  footer: [],
});

/** Une demande : son contenu. Plusieurs d'un coup : leur nombre et leurs auteurs. */
export function requestAlertEmail(
  requests: readonly SiteRequest[],
  adminHref: string,
): EmailContent {
  const [first] = requests;
  const button = { label: "Ouvrir les demandes", href: adminHref };
  if (first && requests.length === 1) {
    const topic = first.topic ? CLUB_TOPICS[first.topic as ClubTopic] : null;
    return {
      subject: `${kindLabel(first.kind)} : ${first.organisation}`,
      preview: topic ?? "Nouvelle demande depuis le site",
      title: first.organisation,
      paragraphs: [
        `${kindLabel(first.kind)}${topic ? ` · ${topic}` : ""}`,
        `${first.name}${first.role ? `, ${first.role}` : ""}\n${first.email}`,
        ...(first.message ? [first.message] : []),
      ],
      button,
      footer: [
        "Répondez à cet e-mail pour écrire directement à cette personne.",
      ],
    };
  }
  return {
    subject: `${requests.length} demandes reçues depuis le site`,
    preview: "Elles vous attendent dans l’administration.",
    title: `${requests.length} nouvelles demandes`,
    paragraphs: [
      requests
        .map(({ kind, organisation }) => `${kindLabel(kind)} : ${organisation}`)
        .join("\n"),
    ],
    button,
    footer: ["Arrivées à quelques minutes d’écart, elles sont regroupées ici."],
  };
}

/** Les deux seuls e-mails couverts par l'accord des pré-inscrits. */
export const CAMPAIGNS = {
  date: { label: "Annonce de la date" },
  release: { label: "Sortie du jeu" },
} as const;

export type Campaign = keyof typeof CAMPAIGNS;

export const parseCampaign = (value: unknown): Campaign | null =>
  value === "date" || value === "release" ? value : null;

/** La date s'annonce avant la sortie, la sortie à partir du jour dit. */
export const canLaunch = (
  campaign: Campaign,
  now: Date,
  launchAt: Date,
): boolean => (campaign === "release") === now >= launchAt;

export function campaignEmail(
  campaign: Campaign,
  {
    launchDay,
    clubCount,
    gameUrl,
    siteUrl,
    leaveHref,
  }: {
    readonly launchDay: string;
    readonly clubCount: number;
    readonly gameUrl: string;
    readonly siteUrl: string;
    readonly leaveHref: string;
  },
): EmailContent {
  const common = {
    footer: [
      "Vous recevez cet e-mail car vous vous êtes pré-inscrit sur rugby-tcg.fr.",
      SIGNATURE,
    ],
    footerLink: { label: "Me désinscrire", href: leaveHref },
  };
  if (campaign === "date")
    return {
      ...common,
      subject: `Rugby TCG sort le ${launchDay}`,
      preview: "La date est fixée. Votre club a-t-il déjà sa carte ?",
      title: `Rendez-vous le ${launchDay}`,
      paragraphs: [
        `C’est fixé : Rugby TCG ouvre ses portes le ${launchDay}. Vous recevrez le lien du jeu à la sortie, et ce sera notre dernier e-mail.`,
        `D’ici là, ${clubCount} clubs ont déjà leur carte, du Top 14 à la Fédérale 3. Cherchez la vôtre.`,
      ],
      button: {
        label: "Voir la carte de mon club",
        href: new URL("/clubs/?utm_source=email-date", siteUrl).href,
      },
    };
  return {
    ...common,
    subject: "Rugby TCG est ouvert",
    preview: "Trois boosters gratuits vous attendent.",
    title: "Le jeu est ouvert !",
    paragraphs: [
      "Vous vouliez être prévenu : Rugby TCG est sorti. Trois boosters gratuits vous attendent, et peut-être votre club dedans.",
      "Rien à télécharger : le jeu s’ouvre dans votre navigateur.",
    ],
    button: {
      label: "Ouvrir mes boosters",
      href: new URL(`/inscription?${SOURCE_PARAM}=email-sortie`, gameUrl).href,
    },
  };
}
