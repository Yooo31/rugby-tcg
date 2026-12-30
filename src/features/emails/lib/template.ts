/** Contenu d'un e-mail du jeu, sans mise en forme : le modèle s'en charge. */
export interface EmailContent {
  readonly subject: string;
  /** Aperçu montré par la messagerie à côté de l'objet. */
  readonly preview: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
  readonly button?: { readonly label: string; readonly href: string };
  /** Petits caractères : pourquoi ce message, qui écrit. */
  readonly footer: readonly string[];
  /** Lien discret en bas de page. */
  readonly footerLink?: { readonly label: string; readonly href: string };
}

const ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Un texte venu d'un visiteur ne doit jamais devenir du HTML. */
const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (character) => ESCAPES[character] ?? character);

const lines = (text: string): string => escapeHtml(text).replace(/\n/g, "<br>");

/*
 * Couleurs en dur : une messagerie ne lit ni nos jetons CSS, ni une feuille de
 * style. Mêmes teintes que les e-mails de compte (`supabase/templates`).
 */
const BODY_FONT = "font-family:Arial,Helvetica,sans-serif;color:#1c2b22";

/** Version HTML : des tableaux et des styles en ligne, seuls compris partout. */
export function emailHtml(content: EmailContent): string {
  const { title, preview, paragraphs, button, footer, footerLink } = content;
  const body = paragraphs
    .map(
      (text) =>
        `<p style="margin:0 0 14px;font-size:16px;line-height:24px">${lines(text)}</p>`,
    )
    .join("");
  const action = button
    ? `<tr><td align="center" style="padding:8px 24px 24px"><a href="${escapeHtml(button.href)}" style="display:inline-block;padding:14px 28px;background:#37d67f;border-radius:12px;color:#05090d;font-size:17px;font-weight:bold;text-decoration:none">${escapeHtml(button.label)}</a></td></tr>`
    : "";
  const small = footer
    .map((text) => `<p style="margin:0 0 10px">${lines(text)}</p>`)
    .join("");
  const link = footerLink
    ? `<p style="margin:0"><a href="${escapeHtml(footerLink.href)}" style="color:#2b5849">${escapeHtml(footerLink.label)}</a></p>`
    : "";
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#ebe0bd">
<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ebe0bd"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#f7f1dc;border-radius:16px;${BODY_FONT}">
<tr><td align="center" style="padding:20px;background:#153429;border-radius:16px 16px 0 0;color:#eef4f0;font-size:22px;font-weight:bold;letter-spacing:1px">RUGBY <span style="color:#37d67f">TCG</span></td></tr>
<tr><td style="padding:28px 24px 8px"><h1 style="margin:0 0 14px;font-size:24px;line-height:30px">${escapeHtml(title)}</h1>${body}</td></tr>
${action}
<tr><td style="padding:0 24px 28px;color:#4b5b50;font-size:14px;line-height:21px">${small}${link}</td></tr>
</table></td></tr></table></body></html>`;
}

/** Version texte, pour les messageries sans HTML et contre le classement en spam. */
export function emailText(content: EmailContent): string {
  const { title, paragraphs, button, footer, footerLink } = content;
  return [
    title,
    ...paragraphs,
    ...(button ? [`${button.label} : ${button.href}`] : []),
    "--",
    ...footer,
    ...(footerLink ? [`${footerLink.label} : ${footerLink.href}`] : []),
  ].join("\n\n");
}
