"use client";

import { CrashScreen } from "@/components/layout/CrashScreen";
import "./globals.css";

/** Dernier filet : une erreur qui casse toute la page (remontée à Sentry en ligne). */
export default function GlobalError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  return (
    <html lang="fr">
      <body className="flex min-h-dvh items-center justify-center p-6">
        <CrashScreen error={error} reset={reset} />
      </body>
    </html>
  );
}
