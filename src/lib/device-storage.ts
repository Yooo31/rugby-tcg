/**
 * Petits réglages de confort gardés sur l'appareil (`localStorage`), jamais
 * une donnée du jeu : celle-ci appartient au serveur. Un stockage refusé
 * (navigation privée, quota) ne casse rien : la valeur dure alors la visite.
 */

/** Valeurs que le navigateur a refusé d'enregistrer. */
const unsaved = new Map<string, string>();
const listeners = new Set<() => void>();

const PREFIX = "rugby-tcg:";

/** Clé d'un réglage propre à ce joueur. */
export const deviceKey = (name: string, username: string) =>
  `${PREFIX}${name}:${username.toLowerCase()}`;

/** Efface de l'appareil tous les réglages de ce joueur (compte supprimé). */
export function forgetPlayer(username: string): void {
  const isTheirs = (key: string) =>
    key.startsWith(PREFIX) && key.endsWith(`:${username.toLowerCase()}`);
  [...unsaved.keys()].filter(isTheirs).forEach((key) => unsaved.delete(key));
  try {
    Object.keys(window.localStorage)
      .filter(isTheirs)
      .forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Stockage refusé : rien n'y a été écrit.
  }
}

export function readDeviceValue(key: string): string | null {
  const kept = unsaved.get(key);
  if (kept !== undefined) return kept;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeDeviceValue(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, value);
  }
  listeners.forEach((listener) => listener());
}

/** Prévient à chaque écriture, autre onglet compris ; renvoie de quoi se désabonner. */
export function subscribeDeviceValues(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
