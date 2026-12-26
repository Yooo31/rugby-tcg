/**
 * Outils statistiques des tests de tirage : les fréquences observées
 * collent-elles aux probabilités publiées (`/probabilites`) ?
 *
 * Les tests tirent avec une graine fixe : ils sont déterministes. Le seuil
 * choisi dit ce que vaut ce déterminisme : avec un tirage conforme, moins
 * d'une graine sur mille ferait échouer le test (risque α = 0,1 %). Une
 * erreur réelle (probabilité décalée d'un point, rareté oubliée, club jamais
 * tiré) donne un écart des dizaines de fois au-dessus du seuil.
 */

/** Quantile à 99,9 % de la loi normale centrée réduite. */
const Z_999 = 3.0902;

/** Quantiles exacts à 99,9 % du χ², pour les petits degrés de liberté. */
const CHI_SQUARE_999: Readonly<Record<number, number>> = {
  1: 10.828,
  2: 13.816,
  3: 16.266,
};

/**
 * Seuil du χ² au risque de 0,1 % pour `degrees` degrés de liberté : table
 * exacte jusqu'à 3, approximation de Wilson-Hilferty au-delà (erreur relative
 * inférieure à 1 % dès 4 degrés).
 */
export function chiSquareCritical(degrees: number): number {
  const exact = CHI_SQUARE_999[degrees];
  if (exact !== undefined) return exact;
  const spread = 2 / (9 * degrees);
  return degrees * (1 - spread + Z_999 * Math.sqrt(spread)) ** 3;
}

/**
 * Statistique du χ² d'adéquation : `observed` compte les tirages de chaque
 * issue, `expected` donne leur probabilité (de somme 1). Une issue observée
 * mais de probabilité nulle rend l'écart infini.
 */
export function chiSquare(
  observed: ReadonlyMap<string, number>,
  expected: Readonly<Record<string, number>>,
): number {
  const total = [...observed.values()].reduce((sum, count) => sum + count, 0);
  let statistic = 0;
  for (const outcome of new Set([
    ...observed.keys(),
    ...Object.keys(expected),
  ])) {
    const count = observed.get(outcome) ?? 0;
    const probability = expected[outcome] ?? 0;
    if (probability === 0) {
      if (count > 0) return Infinity;
      continue;
    }
    const mean = total * probability;
    statistic += (count - mean) ** 2 / mean;
  }
  return statistic;
}

/** Degrés de liberté d'un test d'adéquation : issues possibles moins une. */
export function degreesOfFreedom(
  expected: Readonly<Record<string, number>>,
): number {
  return (
    Object.values(expected).filter((probability) => probability > 0).length - 1
  );
}

/**
 * Écart réduit d'une proportion observée (`hits` sur `trials`) à sa
 * probabilité : au-delà de `Z_TWO_SIDED_999` en valeur absolue, le tirage
 * s'écarte de la probabilité publiée.
 */
export function proportionZ(
  hits: number,
  trials: number,
  probability: number,
): number {
  const spread = Math.sqrt(trials * probability * (1 - probability));
  return (hits - trials * probability) / spread;
}

/** Seuil bilatéral de `proportionZ` au risque de 0,1 %. */
export const Z_TWO_SIDED_999 = 3.2905;

/** Compte les valeurs d'une liste. */
export function tally(values: Iterable<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

/** Probabilité égale pour chaque issue (un club tiré au hasard). */
export function uniform(outcomes: readonly string[]): Record<string, number> {
  return Object.fromEntries(
    outcomes.map((outcome) => [outcome, 1 / outcomes.length]),
  );
}
