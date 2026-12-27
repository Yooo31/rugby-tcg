/** Club tel que le navigateur le reçoit (`/clubs.json`) : le strict nécessaire aux jeux et à la recherche. */
export interface Club {
  readonly id: string;
  readonly nom: string;
  readonly ville: string;
  readonly departement: string;
  readonly region: string;
  /** Adresse de la région, pour y mener. */
  readonly regionSlug: string;
  /** 1 pour le Top 14, 7 pour la Fédérale 3. */
  readonly rang: number;
  readonly division: string;
  /** Noms des couleurs, la dominante d'abord. */
  readonly couleurs: readonly string[];
  /** Sigle, numéro et nom du département, région : de quoi le retrouver sans son nom. */
  readonly cles: string;
  /** Fichier du blason sans sigle, dont le nom ne trahit pas le club. */
  readonly muet: string;
  /** Couleurs inconnues : le blason est gris, donc impossible à reconnaître. */
  readonly neutre: boolean;
}
