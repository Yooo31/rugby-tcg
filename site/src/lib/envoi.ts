/** Envoi des formulaires du site au jeu, qui les enregistre (docs/site.md). */

export type Resultat =
  | { readonly etat: "recu" }
  | {
      readonly etat: "champs";
      readonly champs: Readonly<Record<string, string>>;
    }
  | { readonly etat: "echec"; readonly message: string };

const ECHEC = "L’envoi n’a pas abouti. Vérifiez votre connexion et réessayez.";
const TROP =
  "Trop d’envois depuis votre connexion. Réessayez dans dix minutes.";

export async function envoyer(
  adresse: string,
  valeurs: FormData,
): Promise<Resultat> {
  const corps = new URLSearchParams();
  for (const [nom, valeur] of valeurs)
    if (typeof valeur === "string") corps.append(nom, valeur);
  try {
    const reponse = await fetch(adresse, { method: "POST", body: corps });
    if (reponse.ok) return { etat: "recu" };
    if (reponse.status === 429) return { etat: "echec", message: TROP };
    if (reponse.status !== 400) return { etat: "echec", message: ECHEC };
    const { fields } = (await reponse.json()) as {
      fields: Record<string, string>;
    };
    return { etat: "champs", champs: fields };
  } catch {
    return { etat: "echec", message: ECHEC };
  }
}
