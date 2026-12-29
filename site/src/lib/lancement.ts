/**
 * Date de sortie du jeu, écrite ici et lue à la construction du site.
 * La variable `LAUNCH_AT` (date ISO avec fuseau) la remplace ; vide : pas de date.
 */
export const SORTIE = "2027-02-01T00:00:00+01:00";

export type Lancement =
  | { readonly etat: "sans-date" }
  | { readonly etat: "annonce"; readonly date: Date }
  | { readonly etat: "ouvert" };

export function lancement(launchAt: string | undefined, now: Date): Lancement {
  if (!launchAt) return { etat: "sans-date" };
  const date = new Date(launchAt);
  if (Number.isNaN(date.getTime()))
    throw new Error(`LAUNCH_AT n'est pas une date : ${launchAt}`);
  return date <= now ? { etat: "ouvert" } : { etat: "annonce", date };
}

/** « 1er février 2027 », à l'heure de Paris. */
export const jourDeSortie = (date: Date): string =>
  new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeZone: "Europe/Paris",
  })
    .format(date)
    .replace(/^1 /, "1er ");

/** « 2027-02-01 », le jour à Paris : en temps universel, minuit tomberait la veille. */
export const jourIso = (date: Date): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(date);
