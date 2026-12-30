"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useSyncExternalStore } from "react";
import { reloadIfOutdated } from "@/lib/new-version";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const isOnline = () => navigator.onLine;
/** Une page rendue par le serveur l'a été avec du réseau. */
const isOnlineOnServer = () => true;

/**
 * Écran d'une erreur qui casse toute la page. Hors ligne, ce n'est pas un bug :
 * un changement d'écran n'a pas pu joindre le serveur. On le dit (« Hors-jeu »,
 * comme la page de secours du service worker), on ne le signale pas à Sentry,
 * et la page se recharge seule au retour du réseau. Elle se recharge aussi, une
 * fois, quand elle date d'avant une mise en production.
 */
export function CrashScreen({
  error,
  reset,
}: {
  readonly error: Error;
  readonly reset: () => void;
}) {
  const online = useSyncExternalStore(subscribe, isOnline, isOnlineOnServer);

  useEffect(() => {
    if (online && !reloadIfOutdated(error)) Sentry.captureException(error);
  }, [error, online]);

  useEffect(() => {
    if (online) return;
    const reload = () => window.location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, [online]);

  return (
    <main className="panel flex max-w-sm flex-col items-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-extrabold">
        {online ? "Carton rouge" : "Hors-jeu"}
      </h1>
      <p className="text-chalk-muted text-sm text-pretty">
        {online
          ? "Une erreur inattendue a interrompu le jeu. Elle nous a été signalée."
          : "Pas de connexion. Le jeu revient dès que le réseau est de retour."}
      </p>
      <button
        type="button"
        onClick={online ? reset : () => window.location.reload()}
        className="bg-pitch text-night rounded-control font-display min-h-12 px-5 font-bold uppercase"
      >
        Réessayer
      </button>
    </main>
  );
}
