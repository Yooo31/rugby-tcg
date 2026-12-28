const DOMAINE = "rugby-tcg.fr";

/**
 * Où vit le site. Sur Vercel, c'est le domaine de production du projet : une
 * adresse en vercel.app tant que le vrai domaine n'est pas branché.
 */
const hote = process.env["VERCEL_PROJECT_PRODUCTION_URL"] ?? DOMAINE;

export const ADRESSE = `https://${hote}`;

/** Hors de Google tant que le site n'est pas chez lui : sinon l'adresse provisoire prendrait sa place. */
export const A_SA_PLACE = hote === DOMAINE;
