/**
 * Date du dernier vrai changement des données de l'annuaire. Elle est versionnée
 * avec elles : ni la construction ni Git ne la donnent (Vercel clone sans
 * historique complet). `empreinte.test.ts` échoue si elle n'a pas suivi.
 *
 * Lu aussi par `astro.config.mjs` : pas d'alias `@` ici.
 */
import suivi from "../../../src/data/catalog/updated.json" with { type: "json" };

/** Jour au format AAAA-MM-JJ. */
export const DONNEES_DU: string = suivi.date;

/** « 29 octobre 2026 » : le jour écrit, quel que soit le fuseau de la machine. */
export const enFrancais = (jour: string) =>
  new Intl.DateTimeFormat("fr", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(jour),
  );

/** Date à mettre au plan du site. Hors de l'annuaire, rien : mieux qu'une date fausse. */
export const dateDeLaPage = (chemin: string): string | undefined =>
  chemin.startsWith("/clubs/") ? DONNEES_DU : undefined;
