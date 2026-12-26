import * as Sentry from "@sentry/nextjs";
import { z } from "zod";
import { sentryOptions } from "@/lib/sentry/options";

// Zod teste `new Function` pour accélérer ses validations ; la CSP du site
// interdit `eval` et le navigateur signale chaque essai. Sans ce test, la
// validation reste la même, un peu moins rapide : rien de sensible ici.
z.config({ jitless: true });

// Erreurs du navigateur, envoyées par la route relais du site (CSP inchangée).
Sentry.init(
  sentryOptions({
    dsn: process.env["NEXT_PUBLIC_SENTRY_DSN"],
    environment:
      process.env["NEXT_PUBLIC_SENTRY_ENVIRONMENT"] ??
      process.env["NEXT_PUBLIC_VERCEL_ENV"],
  }),
);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
