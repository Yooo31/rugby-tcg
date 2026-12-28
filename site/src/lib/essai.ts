import type { Club } from "./club";

/** Club d'essai, pour les tests. */
export function club(id: string, options: Partial<Club> = {}): Club {
  return {
    id,
    nom: id,
    ville: "Toulouse",
    departement: "Haute-Garonne",
    region: "Occitanie",
    regionSlug: "occitanie",
    rang: 1,
    division: "Top 14",
    couleurs: ["rouge", "noir"],
    cles: "31 Haute-Garonne Occitanie",
    muet: id,
    neutre: false,
    ...options,
  };
}
