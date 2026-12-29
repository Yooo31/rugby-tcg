/**
 * Page ouverte avant une mise en production : son code appelle une action que
 * le nouveau serveur ne connaît plus. Rien n'a été exécuté, il suffit de
 * recharger pour prendre la nouvelle version.
 */

/** Nom posé par Next.js (`unstable_isUnrecognizedActionError` fait le même tri). */
const UNKNOWN_ACTION_ERROR = "UnrecognizedActionError";

const RELOADED_KEY = "rugby-tcg:nouvelle-version";
/** Si l'erreur revient avant ce délai, recharger n'a servi à rien : on la montre. */
const RETRY_AFTER_MS = 60 * 1000;

/** Note le rechargement ; faux s'il vient d'avoir lieu, ou ne peut être noté. */
function canReload(now: number): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOADED_KEY) ?? 0);
    if (now - last < RETRY_AFTER_MS) return false;
    window.sessionStorage.setItem(RELOADED_KEY, String(now));
    return true;
  } catch {
    // Sans mémoire du premier essai, on risquerait de recharger sans fin.
    return false;
  }
}

/** Recharge la page si l'erreur vient d'une ancienne version. Vrai si elle se recharge. */
export function reloadIfOutdated(error: unknown, now = Date.now()): boolean {
  if (!(error instanceof Error) || error.name !== UNKNOWN_ACTION_ERROR)
    return false;
  if (!canReload(now)) return false;
  window.location.reload();
  return true;
}
