import type { Lancement } from "./lancement";

/** Page consultée pour écrire une information, à la date de la version lue. */
export interface Source {
  readonly nom: string;
  readonly url: string;
  /** Jour AAAA-MM-JJ de la version lue : une fiche de boutique change sans prévenir. */
  readonly consulteLe: string;
}

/** Ce que toute page qui cite un jeu d'un autre éditeur doit savoir de lui. */
export interface JeuCite {
  readonly nom: string;
  /** À passer à `true` seulement quand une personne y a vraiment joué. */
  readonly essaye: boolean;
}

/**
 * On ne parle pas d'un jeu que personne n'a essayé, et on ne recommande pas le
 * nôtre tant qu'il est fermé : la page n'est alors pas construite du tout.
 */
export const publiable = (
  jeux: readonly JeuCite[],
  etat: Lancement["etat"],
): boolean =>
  etat === "ouvert" && jeux.length > 0 && jeux.every((jeu) => jeu.essaye);

/**
 * Chemins d'une page en `[...page].astro` : son adresse nue si elle est
 * publiée, aucun sinon. Une page fixe serait construite quoi qu'il arrive.
 */
export const cheminsSi = (publiee: boolean) =>
  publiee ? [{ params: { page: undefined } }] : [];

/** « 17 novembre 2026 ». Le jour est lu en UTC pour ne pas glisser d'un fuseau à l'autre. */
export const dateLongue = (jour: string): string =>
  new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(jour));
