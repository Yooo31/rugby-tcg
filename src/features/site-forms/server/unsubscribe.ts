import "server-only";
import { z } from "zod";
import { siteEmailData } from "@/data/server";

const tokenSchema = z.uuid();

/** Jeton d'un lien reçu par e-mail, ou `null` s'il est abîmé. */
export const parseToken = (value: unknown): string | null =>
  tokenSchema.safeParse(value).data ?? null;

/**
 * Désinscription en un clic, appelée par la messagerie (RFC 8058) : pas de
 * page, pas d'origine. Même réponse que le jeton soit connu ou non.
 */
export async function unsubscribeResponse(request: Request): Promise<Response> {
  const token = parseToken(new URL(request.url).searchParams.get("token"));
  if (token) await siteEmailData.leave(token);
  return new Response(null, { status: 204 });
}

/** Une messagerie sans désinscription en un clic ouvre le lien : on lui montre la page. */
export function unsubscribeRedirect(request: Request): Response {
  const url = new URL(request.url);
  url.pathname = "/pre-inscription/quitter";
  return Response.redirect(url, 303);
}
