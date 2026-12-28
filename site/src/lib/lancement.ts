/**
 * Date de sortie du jeu, réglable sans toucher au code : variable `LAUNCH_AT`
 * (date ISO avec fuseau), lue à la construction du site. Vide : pas de date.
 */
export type Lancement =
  | { readonly etat: "sans-date" }
  | { readonly etat: "annonce"; readonly date: Date }
  | { readonly etat: "ouvert" };

export function lancement(launchAt: string | undefined, now: Date): Lancement {
  if (!launchAt) return { etat: "sans-date" };
  const date = new Date(launchAt);
  if (Number.isNaN(date.getTime()))
    throw new Error(`LAUNCH_AT n'est pas une date : ${launchAt}`);
  return date <= now ? { etat: "ouvert" } : { etat: "annonce", date };
}
