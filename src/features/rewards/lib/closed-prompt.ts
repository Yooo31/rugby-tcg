/**
 * Popin fermée par « Plus tard ». Elle le reste pendant toute la visite, puis
 * revient à la prochaine ouverture du jeu : nouvel onglet, ou retour après une
 * absence. Un téléphone garde des jours le même onglet, et le jeu installé en
 * arrière-plan : l'onglet seul ne dit pas si le joueur est revenu.
 */

/** Une absence plus longue compte comme une nouvelle ouverture du jeu. */
const ABSENCE_MS = 30 * 60 * 1000;

/** Valeur gardée tant que le joueur est là ; l'heure de son départ sinon. */
const HERE = "ici";

/** Fermetures que le navigateur a refusé d'enregistrer. */
const unsaved = new Map<string, string>();

function read(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key) ?? unsaved.get(key) ?? null;
  } catch {
    return unsaved.get(key) ?? null;
  }
}

function write(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    unsaved.set(key, value);
  }
}

function isExpired(value: string, now: number): boolean {
  return value !== HERE && now - Number(value) >= ABSENCE_MS;
}

export function isPromptClosed(key: string, now = Date.now()): boolean {
  const value = read(key);
  return value !== null && !isExpired(value, now);
}

export const closePrompt = (key: string) => write(key, HERE);

/** Le joueur quitte le jeu des yeux : l'absence commence. */
export function leavePrompt(key: string, now = Date.now()): void {
  if (read(key) === HERE) write(key, String(now));
}

/** Il revient : la fermeture tient encore, ou s'oublie. */
export function resumePrompt(key: string, now = Date.now()): void {
  const value = read(key);
  if (value === null) return;
  if (!isExpired(value, now)) {
    write(key, HERE);
    return;
  }
  unsaved.delete(key);
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Stockage refusé : rien n'y a été écrit.
  }
}
