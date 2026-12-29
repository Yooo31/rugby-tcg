/** Ce que les pages partagent dans le navigateur. */
import { CAMPAIGN_PARAM } from "@/lib/source";
import type { Club } from "./club";

let clubs: Promise<Club[]> | null = null;

/** Liste des clubs, chargée au premier besoin et une seule fois par page. */
export function chargerClubs(): Promise<Club[]> {
  clubs ??= fetch("/clubs.json").then((reponse) => {
    if (!reponse.ok) throw new Error(`clubs.json : ${reponse.status}`);
    return reponse.json() as Promise<Club[]>;
  });
  // Un échec ne doit pas rester en mémoire : la saisie suivante réessaie.
  clubs.catch(() => {
    clubs = null;
  });
  return clubs;
}

/** L'adresse de cette page à partager : la provenance du joueur n'est pas celle de ses amis. */
export const adresseAPartager = () =>
  `${location.origin}${location.pathname}?${CAMPAIGN_PARAM}=partage`;

/** Partage du téléphone, sinon copie. Renvoie ce qu'il faut dire au joueur. */
export async function partager(texte: string): Promise<string> {
  try {
    if (navigator.share) {
      await navigator.share({ text: texte });
      return "";
    }
    await navigator.clipboard.writeText(texte);
    return "Résultat copié : collez-le où vous voulez.";
  } catch (erreur) {
    // Le joueur a refermé le partage : rien à dire.
    if (erreur instanceof DOMException && erreur.name === "AbortError")
      return "";
    return "Le partage n’a pas fonctionné sur cet appareil.";
  }
}

/** Lecture et écriture sur l'appareil, qui peut les refuser (navigation privée). */
export function lire<T>(cle: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(cle) ?? "null") as T | null;
  } catch {
    return null;
  }
}
export function garder(cle: string, valeur: unknown): void {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {
    // Sans stockage, la partie se joue quand même : elle ne sera pas retrouvée.
  }
}
