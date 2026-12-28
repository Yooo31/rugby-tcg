import type { Rng } from "@/lib/rng";
import type { Club } from "./club";

export const QUESTIONS = 10;
const CHOIX = 4;

export const NIVEAUX = [
  { id: "pro", nom: "Pros", detail: "Top 14 et Pro D2", rangs: [1, 2] },
  {
    id: "national",
    nom: "Connaisseurs",
    detail: "Nationale à Fédérale 1",
    rangs: [3, 4, 5],
  },
  {
    id: "clocher",
    nom: "Bord de terrain",
    detail: "Fédérale 2 et 3",
    rangs: [6, 7],
  },
] as const;
export type NiveauId = (typeof NIVEAUX)[number]["id"];

export interface Question {
  readonly reponse: Club;
  readonly choix: readonly Club[];
}

function tirer<T>(liste: readonly T[], nombre: number, rng: Rng): T[] {
  const reste = [...liste];
  const tires: T[] = [];
  while (tires.length < nombre && reste.length > 0)
    tires.push(...reste.splice(Math.floor(rng() * reste.length), 1));
  return tires;
}

const memesCouleurs = (a: Club, b: Club) =>
  [...a.couleurs].sort().join() === [...b.couleurs].sort().join();

/**
 * Dix blasons du niveau, chacun avec trois autres clubs. Leurs couleurs diffèrent :
 * une seule réponse est possible. Leur division est la même : les étoiles du
 * blason ne la donnent pas.
 */
export function creerQuiz(
  clubs: readonly Club[],
  niveau: NiveauId,
  rng: Rng,
): Question[] {
  const rangs: readonly number[] =
    NIVEAUX.find(({ id }) => id === niveau)?.rangs ?? [];
  const candidats = clubs.filter((c) => rangs.includes(c.rang) && !c.neutre);
  return tirer(candidats, QUESTIONS, rng).map((reponse) => {
    const autres = candidats.filter(
      (c) =>
        c.id !== reponse.id &&
        c.rang === reponse.rang &&
        !memesCouleurs(c, reponse),
    );
    const choix = tirer(
      [reponse, ...tirer(autres, CHOIX - 1, rng)],
      CHOIX,
      rng,
    );
    return { reponse, choix };
  });
}
