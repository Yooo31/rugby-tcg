/**
 * Sortie du jeu, à minuit heure de Paris. Une seule date pour le site public
 * (`site/src/lib/lancement.ts`) et pour les e-mails aux pré-inscrits.
 */
export const LAUNCH_AT = "2027-02-01T00:00:00+01:00";

/** « 1er février 2027 », à l'heure de Paris. */
export const launchDayLabel = (date: Date): string =>
  new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeZone: "Europe/Paris",
  })
    .format(date)
    .replace(/^1 /, "1er ");
