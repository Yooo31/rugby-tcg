import type { Club } from "./club";

/** Sans accent ni ponctuation, « st » valant « saint » : comme on tape au téléphone. */
export function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\bst\b/g, "saint")
    .replace(/\bste\b/g, "sainte")
    .trim();
}

/** « Stade toulousain rugby » : ce mot n'aide à trouver aucun club. */
const MOT_VIDE = "rugby";

/** Rang d'un club dans les réponses : sigle, début du nom, début de la ville, puis le reste. */
function pertinence(club: Club, texte: string): number {
  if (normaliser(club.cles).split(" ")[0] === texte) return 0;
  if (normaliser(club.nom).startsWith(texte)) return 1;
  if (normaliser(club.ville).startsWith(texte)) return 2;
  return `${normaliser(club.nom)} ${normaliser(club.ville)}`.includes(texte)
    ? 3
    : 4;
}

/** Clubs dont le nom, la ville, le sigle, le département ou la région contient chaque mot saisi. */
export function chercher(
  clubs: readonly Club[],
  saisie: string,
  limite: number,
): Club[] {
  const mots = normaliser(saisie).split(" ").filter(Boolean);
  const utiles = mots.filter((mot) => mot !== MOT_VIDE);
  const cherches = utiles.length > 0 ? utiles : mots;
  if (cherches.length === 0) return [];
  const texte = cherches.join(" ");
  return clubs
    .filter((club) => {
      const tout = ` ${normaliser(`${club.nom} ${club.ville} ${club.cles}`)}`;
      return cherches.every((mot) => tout.includes(mot));
    })
    .map((club) => ({ club, ordre: pertinence(club, texte) }))
    .sort((a, b) => a.ordre - b.ordre || a.club.rang - b.club.rang)
    .slice(0, limite)
    .map(({ club }) => club);
}
