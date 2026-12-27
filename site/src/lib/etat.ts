import { lancement } from "./lancement";

/** État du site à la construction : date de sortie, adresse du jeu, pré-inscription. */
export const LANCEMENT = lancement(process.env["LAUNCH_AT"], new Date());
export const ADRESSE_DU_JEU = "https://app.rugby-tcg.fr";
/** Adresse qui reçoit les pré-inscriptions (#117). Absente, le formulaire ne s'affiche pas. */
export const PRE_INSCRIPTION = process.env["WAITLIST_URL"] ?? null;
/** Démonstration : le formulaire se montre mais n'envoie rien, et le site reste hors de Google. */
export const DEMO = process.env["DEMO"] === "1";
export const INSCRIPTION_OUVERTE = DEMO || PRE_INSCRIPTION !== null;

export const dateDeSortie =
  LANCEMENT.etat === "annonce"
    ? new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "long",
        timeZone: "Europe/Paris",
      }).format(LANCEMENT.date)
    : null;
