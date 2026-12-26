import {
  bestCard,
  cardKey,
  cardSchema,
  type Card,
  type Club,
  type Collection,
  type OwnedCard,
} from "@/domain";

/** Choix relu de l'appareil ; `null` s'il est absent ou abîmé. */
function parseChoice(saved: string | null): Card | null {
  if (saved === null) return null;
  try {
    return cardSchema.safeParse(JSON.parse(saved)).data ?? null;
  } catch {
    return null;
  }
}

/** Carte à la une : celle que le joueur a choisie, sinon sa meilleure carte. */
export function featuredCard(
  saved: string | null,
  collection: Collection,
  clubsById: ReadonlyMap<string, Club>,
): OwnedCard | null {
  const choice = parseChoice(saved);
  const chosen =
    choice && clubsById.has(choice.clubId)
      ? collection.find((owned) => cardKey(owned) === cardKey(choice))
      : undefined;
  return chosen ?? bestCard(collection, clubsById);
}
