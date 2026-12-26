/**
 * Petits réglages de confort gardés sur l'appareil (`localStorage`), jamais
 * une donnée du jeu : celle-ci appartient au serveur. Un stockage refusé
 * (navigation privée, quota) ne casse rien : la valeur dure alors la visite.
 */

/** Valeurs que le navigateur a refusé d'enregistrer. */
const unsaved = new Map<string, string>();
const listeners = new Set<() => void>();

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
