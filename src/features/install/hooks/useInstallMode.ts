"use client";

import { useSyncExternalStore } from "react";
import { isOpenedFromIcon } from "@/lib/device";
import {
  installGuide,
  installMode,
  type InstallGuide,
  type InstallMode,
} from "../lib/install";

/** Invite d'installation de Chrome (absente des types du DOM). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed" }>;
}

// L'invite peut arriver avant l'affichage de l'écran : on la garde dès le
// chargement du module, pour la ressortir au clic.
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let wasInstalled = false;
/** Change à chaque événement : React relit alors l'invite et l'installation. */
let version = 0;
const listeners = new Set<() => void>();
const notify = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};

let isListening = false;

/**
 * Écoute l'invite d'installation, une seule fois par page. Appelée par la
 * coquille du jeu sur toutes les pages : l'invite peut arriver n'importe où,
 * avant même l'affichage de la carte d'installation.
 */
export function listenForInstallPrompt(): void {
  if (isListening || typeof window === "undefined") return;
  isListening = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    // Le navigateur ne propose que ce qui n'est pas, ou plus, installé.
    wasInstalled = false;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    wasInstalled = true;
    notify();
  });
}

listenForInstallPrompt();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getVersion = () => version;
const getServerVersion = () => -1;

/**
 * Comment proposer l'installation sur cet appareil ; `null` tant que la page
 * n'est pas affichée dans le navigateur (rendu serveur).
 */
export function useInstallMode(): {
  readonly mode: InstallMode | null;
  /** Marche à suivre du téléphone ; `null` sur un ordinateur. */
  readonly guide: InstallGuide | null;
  /** Ouvert depuis l'icône, et pas seulement installé à l'instant. */
  readonly isStandalone: boolean;
  readonly install: () => Promise<void>;
} {
  useSyncExternalStore(subscribe, getVersion, getServerVersion);
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const isStandalone = isClient && isOpenedFromIcon();
  const mode = isClient
    ? installMode({
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints,
        isStandalone: wasInstalled || isStandalone,
        hasPrompt: deferredPrompt !== null,
      })
    : null;

  const install = async () => {
    const pending = deferredPrompt;
    if (!pending) return;
    try {
      await pending.prompt();
      const { outcome } = await pending.userChoice;
      // Android installe pendant quelques secondes, avant `appinstalled`.
      if (outcome === "accepted") wasInstalled = true;
    } catch {
      // Invite refusée par le navigateur : le joueur pourra installer par le menu.
    } finally {
      // Une invite ne sert qu'une fois, qu'elle aboutisse ou non.
      deferredPrompt = null;
      notify();
    }
  };

  const guide = isClient ? installGuide(navigator) : null;

  return { mode, guide, isStandalone, install };
}
