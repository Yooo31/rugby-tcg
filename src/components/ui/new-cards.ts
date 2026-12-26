/** Nombre de cartes pas encore vues, en toutes lettres (lu à la place d'une pastille). */
export const newCardsText = (count: number) =>
  count > 1 ? `${count} nouvelles cartes` : "1 nouvelle carte";
