import { createSeededRng } from "@/lib/rng";
import { daysBetween, toDayKey } from "@/lib/dates";
import type { Club } from "./club";

/** Premier jour du jeu : il porte le numéro 1. */
const PREMIER_JOUR = "2026-12-27";
export const ESSAIS = 8;
/** Après tant d'essais, le blason sans sigle apparaît. */
export const ESSAIS_AVANT_BLASON = 4;
const PROS = { rangs: [1, 2], indice: "Il joue en Top 14 ou en Pro D2." };
const NATIONAUX = {
  rangs: [3, 4, 5],
  indice: "Il joue entre la Nationale et la Fédérale 1.",
};
const CLOCHER = {
  rangs: [6, 7],
  indice: "Le samedi, défi clocher : il joue en Fédérale 2 ou 3.",
};
/** Du dimanche au samedi. Quatre jours pour les pros : un amateur doit pouvoir gagner souvent. */
const SEMAINE = [
  PROS,
  PROS,
  NATIONAUX,
  PROS,
  NATIONAUX,
  PROS,
  CLOCHER,
] as const;
/** Le premier jour est un dimanche. */
const themeDuJour = (index: number) =>
  SEMAINE[index % SEMAINE.length] as (typeof SEMAINE)[number];

export const indiceDuJour = (numero: number): string =>
  themeDuJour(Math.max(0, numero - 1)).indice;

const GRAINE = 1823;

/** Numéro de la partie du jour, à l'heure de Paris : la même pour tout le monde. */
export function numeroDuJour(date: Date): number {
  return daysBetween(PREMIER_JOUR, toDayKey(date)) + 1;
}

function melanger<T>(liste: readonly T[], graine: number): T[] {
  const rng = createSeededRng(graine);
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copie[i], copie[j]] = [copie[j] as T, copie[i] as T];
  }
  return copie;
}

/** Club à deviner : aucun ne revient avant que toutes ses divisions soient épuisées. */
export function clubDuJour(clubs: readonly Club[], numero: number): Club {
  const index = Math.max(0, numero - 1);
  const theme = themeDuJour(index);
  // L'ordre du catalogue peut changer sans que le club du jour change.
  const candidats = clubs
    .filter((c) => theme.rangs.some((rang) => rang === c.rang) && !c.neutre)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const jourDeSemaine = index % SEMAINE.length;
  const parSemaine = SEMAINE.filter((jour) => jour === theme).length;
  const dejaCetteSemaine = SEMAINE.slice(0, jourDeSemaine).filter(
    (jour) => jour === theme,
  ).length;
  const tour =
    Math.floor(index / SEMAINE.length) * parSemaine + dejaCetteSemaine;
  const cycle = Math.floor(tour / candidats.length);
  const ordre = melanger(
    candidats,
    GRAINE + SEMAINE.indexOf(theme) * 1000 + cycle,
  );
  return ordre[tour % candidats.length] as Club;
}

export interface Indices {
  readonly trouve: boolean;
  /** Le club cherché joue plus haut, plus bas ou dans la même division. */
  readonly division: "egal" | "plus-haut" | "plus-bas";
  readonly region: boolean;
  readonly departement: boolean;
  readonly couleurs: "toutes" | "une-partie" | "aucune";
}

export function comparer(essai: Club, cible: Club): Indices {
  const communes = essai.couleurs.filter((c) => cible.couleurs.includes(c));
  const identiques =
    communes.length === essai.couleurs.length &&
    essai.couleurs.length === cible.couleurs.length;
  return {
    trouve: essai.id === cible.id,
    division:
      essai.rang === cible.rang
        ? "egal"
        : cible.rang < essai.rang
          ? "plus-haut"
          : "plus-bas",
    region: essai.region === cible.region,
    departement: essai.departement === cible.departement,
    couleurs: identiques
      ? "toutes"
      : communes.length > 0
        ? "une-partie"
        : "aucune",
  };
}

const OUI = "🟩";
const PRESQUE = "🟨";
const NON = "⬜";

/** Résultat à coller dans une conversation : il ne dévoile pas le club. */
export function textePartage(
  numero: number,
  indices: readonly Indices[],
  adresse: string,
): string {
  const gagne = indices.at(-1)?.trouve ?? false;
  const grille = indices.map((i) =>
    [
      i.division === "egal" ? OUI : NON,
      i.region ? OUI : NON,
      i.departement ? OUI : NON,
      i.couleurs === "toutes" ? OUI : i.couleurs === "aucune" ? NON : PRESQUE,
    ].join(""),
  );
  return [
    `Club du jour n° ${numero} : ${gagne ? indices.length : "X"}/${ESSAIS}`,
    ...grille,
    adresse,
  ].join("\n");
}
