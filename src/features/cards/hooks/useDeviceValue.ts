"use client";

import { useSyncExternalStore } from "react";
import { readDeviceValue, subscribeDeviceValues } from "@/lib/device-storage";

/** Réglage gardé sur l'appareil ; `null` s'il est absent, ou côté serveur. */
export function useDeviceValue(key: string | null): string | null {
  return useSyncExternalStore(
    subscribeDeviceValues,
    () => (key === null ? null : readDeviceValue(key)),
    () => null,
  );
}

/**
 * Clé propre au joueur : deux comptes sur le même appareil ne partagent rien.
 * `null` tant qu'il n'a pas de pseudo.
 */
export function playerKey(name: string, username: string | null) {
  return username === null
    ? null
    : `rugby-tcg:${name}:${username.toLowerCase()}`;
}
