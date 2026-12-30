import "server-only";
import { createHmac } from "node:crypto";
import { after } from "next/server";
import type { z } from "zod";
import { createServerRateLimiter, siteData } from "@/data/server";
import { isSiteOrigin } from "../lib/origins";
import {
  cleanText,
  CONSENT_VERSION,
  requestFormSchema,
  TRAP_FIELD,
  waitlistFormSchema,
} from "../lib/schemas";
import { visitorNetwork } from "../lib/visitor";
import { sendConfirmation, sendRequestEmails } from "./deliver";

/** Large pour un message de 2 000 caractères accentués, dérisoire pour un abus. */
const MAX_BODY_LENGTH = 20_000;

/**
 * Envois permis par adresse IP : assez pour un club-house qui s'inscrit sur le
 * même Wi-Fi, trop peu pour remplir la base.
 */
const limiter = createServerRateLimiter({
  limit: 20,
  windowMs: 10 * 60 * 1000,
});

/**
 * Clé de débit : une empreinte, pour ne pas garder l'adresse IP elle-même. Avec
 * un secret du serveur, sans quoi essayer toutes les IPv4 la retrouverait.
 */
function visitorKey(request: Request): string {
  // Posée par Vercel, qui écrase celle qu'enverrait le visiteur.
  const ip = request.headers.get("x-real-ip") ?? "inconnue";
  const digest = createHmac("sha256", process.env["CRON_SECRET"] ?? "")
    .update(visitorNetwork(ip))
    .digest("hex");
  return `site:${digest}`;
}

/** Première erreur de chaque champ, montrée sous le champ par le site. */
function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const { path, message } of error.issues)
    errors[String(path[0])] ??= message;
  return errors;
}

/**
 * Chaque formulaire : valider, enregistrer, puis écrire. Les e-mails partent
 * après la réponse : une panne d'envoi n'annule rien, et le temps de réponse
 * ne dit pas si une adresse était déjà inscrite.
 */
const FORMS = {
  "pre-inscription": async (values: unknown) => {
    const form = waitlistFormSchema.safeParse(values);
    if (!form.success) return form.error;
    const { email, source } = form.data;
    await siteData.joinWaitlist(email, CONSENT_VERSION, source);
    after(() => sendConfirmation(email));
    return null;
  },
  demande: async (values: unknown) => {
    const form = requestFormSchema.safeParse(values);
    if (!form.success) return form.error;
    await siteData.saveRequest(form.data);
    after(() => sendRequestEmails(form.data.email));
    return null;
  },
} as const;

/**
 * Reçoit un formulaire du site public. Sans session : l'origine, le débit et
 * le champ piège écartent les abus. La réponse ne dit jamais si une adresse
 * était déjà inscrite.
 */
export async function siteFormResponse(
  request: Request,
  name: string,
): Promise<Response> {
  const origin = request.headers.get("origin");
  if (!isSiteOrigin(origin, process.env["PUBLIC_SITE_ORIGINS"]))
    return Response.json({ error: "origin" }, { status: 403 });
  const reply = (body: object, status = 200) =>
    Response.json(body, {
      status,
      headers: { "Access-Control-Allow-Origin": origin, Vary: "Origin" },
    });

  if (!Object.hasOwn(FORMS, name)) return reply({ error: "unknown" }, 404);
  if (!(await limiter.take(visitorKey(request))))
    return reply({ error: "rate-limit" }, 429);

  const body = await request.text();
  if (body.length > MAX_BODY_LENGTH) return reply({ error: "too-long" }, 413);
  const values = Object.fromEntries(
    [...new URLSearchParams(body)].map(([key, text]) => [key, cleanText(text)]),
  );
  // Même réponse qu'un envoi réussi : le robot n'apprend rien.
  if (values[TRAP_FIELD]) return reply({ ok: true });

  const error = await FORMS[name as keyof typeof FORMS](values);
  return error
    ? reply({ error: "fields", fields: fieldErrors(error) }, 400)
    : reply({ ok: true });
}
