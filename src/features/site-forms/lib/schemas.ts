import { z } from "zod";
import { cleanSource } from "@/lib/source";

/** Limites de saisie, reprises par les champs du site et par la base (`site_forms`). */
// fallow-ignore-next-line unused-export -- lu par le site (`site/`)
export const MAX_EMAIL_LENGTH = 254;
// fallow-ignore-next-line unused-export -- lu par le site (`site/`)
export const MAX_FIELD_LENGTH = 120;
// fallow-ignore-next-line unused-export -- lu par le site (`site/`)
export const MAX_MESSAGE_LENGTH = 2000;

/** Texte de la case à cocher accepté par les pré-inscrits : à changer avec lui. */
export const CONSENT_VERSION = "2026-12-28";

/** Champ caché du site : un visiteur ne le voit pas, un robot le remplit. */
export const TRAP_FIELD = "website";

/**
 * Retire les caractères de contrôle (Postgres refuse le nul) et invisibles
 * (un nom vide à l'œil). Restent le retour à la ligne et le liant des emojis.
 */
export function cleanText(text: string): string {
  return text.replace(/[\p{Cc}\p{Cf}]/gu, (character) =>
    character === "\n" || character === "\u200d" ? character : "",
  );
}

export const CLUB_TOPICS = {
  logo: "Autoriser notre logo",
  correction: "Corriger notre fiche",
  other: "Autre sujet",
} as const;

export type ClubTopic = keyof typeof CLUB_TOPICS;

const email = z
  .string({ error: "Indiquez votre adresse e-mail." })
  .trim()
  .toLowerCase()
  .max(MAX_EMAIL_LENGTH, "Cette adresse est trop longue.")
  .pipe(
    z.email("Vérifiez cette adresse. Exemple, sans accent : prenom@exemple.fr"),
  );

const field = (missing: string) =>
  z
    .string({ error: missing })
    .trim()
    .min(1, missing)
    .max(MAX_FIELD_LENGTH, `${MAX_FIELD_LENGTH} caractères au plus.`);

const message = z
  .string({ error: "Écrivez votre message." })
  .trim()
  .max(MAX_MESSAGE_LENGTH, `${MAX_MESSAGE_LENGTH} caractères au plus.`);

export const waitlistFormSchema = z.object({
  email,
  consent: z.literal("on", {
    error: "Cochez la case pour que nous puissions vous écrire.",
  }),
  /** Illisible ou absente, elle ne fait jamais échouer une pré-inscription. */
  source: z.unknown().optional().transform(cleanSource),
});

const partnerFormSchema = z.object({
  kind: z.literal("partner"),
  organisation: field("Indiquez votre organisation."),
  name: field("Indiquez votre nom."),
  email,
  message: message.min(1, "Écrivez votre message."),
});

const clubFormSchema = z
  .object({
    kind: z.literal("club"),
    organisation: field("Indiquez le nom de votre club."),
    name: field("Indiquez votre nom."),
    role: field("Indiquez votre fonction dans le club."),
    topic: z.enum(Object.keys(CLUB_TOPICS) as [ClubTopic, ...ClubTopic[]], {
      error: "Choisissez un sujet.",
    }),
    email,
    message: message.default(""),
  })
  // Autoriser son logo se comprend sans message ; le reste, non.
  .refine((form) => form.topic === "logo" || form.message !== "", {
    path: ["message"],
    error: "Dites-nous ce qu’il faut savoir ou corriger.",
  });

export const requestFormSchema = z.discriminatedUnion("kind", [
  partnerFormSchema,
  clubFormSchema,
]);
