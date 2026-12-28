import { lancement } from "./lancement";

/** État du site à la construction : date de sortie, adresse du jeu, formulaires. */
export const LANCEMENT = lancement(process.env["LAUNCH_AT"], new Date());
export const ADRESSE_DU_JEU = "https://app.rugby-tcg.fr";
/**
 * Route du jeu qui enregistre les formulaires. À passer sur `app.rugby-tcg.fr`
 * avec le domaine ; `FORMS_URL` la remplace en développement et en test.
 */
export const FORMULAIRES =
  process.env["FORMS_URL"] ?? "https://rugby-tcg.vercel.app/api/site";
/** Démonstration : le formulaire se montre mais n'envoie rien, et le site reste hors de Google. */
export const DEMO = process.env["DEMO"] === "1";

export const dateDeSortie =
  LANCEMENT.etat === "annonce"
    ? new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "long",
        timeZone: "Europe/Paris",
      }).format(LANCEMENT.date)
    : null;
