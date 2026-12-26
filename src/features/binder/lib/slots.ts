import {
  albumClubs,
  computePower,
  getDivision,
  holdingsByClub,
  type Album,
  type Club,
  type ClubHoldings,
  type OwnedCard,
  type Rarity,
  type SpecialCardId,
} from "@/domain";
import type { ReadyGame } from "@/features/game";

/** Un emplacement d'une page du classeur. */
export type BinderSlot =
  | {
      readonly kind: "special";
      readonly id: SpecialCardId;
      readonly count: number;
      readonly isNew: boolean;
    }
  | {
      readonly kind: "card";
      readonly club: Club;
      readonly rarity: Rarity;
      /** Exemplaires de la rareté montrée. */
      readonly count: number;
      /** Exemplaires par rareté obtenue, pour la fiche. */
      readonly copies: ClubHoldings["copies"];
      readonly isNew: boolean;
    }
  | { readonly kind: "missing"; readonly club: Club };

type IsNew = (card: Pick<OwnedCard, "firstObtainedAt">) => boolean;

const latestFirst = (a: OwnedCard, b: OwnedCard) =>
  b.firstObtainedAt.localeCompare(a.firstObtainedAt);

/**
 * Toutes les cartes du joueur, de la dernière obtenue à la première : une par
 * rareté, car c'est elle qui vient d'arriver. Les cartes spéciales, hors
 * albums, restent en tête : on ne les verrait nulle part ailleurs.
 */
export function latestSlots(game: ReadyGame, isNew: IsNew): BinderSlot[] {
  const holdings = holdingsByClub(game.collection);
  const specials = game.specialCards.map((owned): BinderSlot => ({
    kind: "special",
    id: owned.id,
    count: owned.count,
    isNew: isNew(owned),
  }));
  const cards = game.collection
    .toSorted(latestFirst)
    .flatMap((owned): BinderSlot[] => {
      const club = game.clubsById.get(owned.clubId);
      const copies = holdings.get(owned.clubId)?.copies;
      if (!club || !copies) return [];
      const { rarity, count } = owned;
      return [
        { kind: "card", club, rarity, count, copies, isNew: isNew(owned) },
      ];
    });
  return [...specials, ...cards];
}

/** Du plus haut niveau au plus bas, puis du plus puissant au plus faible. */
function bySportingLevel(a: Club, b: Club): number {
  return (
    getDivision(a.division).tier - getDivision(b.division).tier ||
    computePower(b) - computePower(a) ||
    a.name.localeCompare(b.name, "fr")
  );
}

/** Un emplacement par club de l'album : sa plus belle carte, ou sa place vide. */
export function albumSlots(
  album: Album,
  game: ReadyGame,
  isNew: IsNew,
): BinderSlot[] {
  const holdings = holdingsByClub(game.collection);
  const newCards = new Set(
    game.collection
      .filter(isNew)
      .map(({ clubId, rarity }) => `${clubId}:${rarity}`),
  );
  return albumClubs(album, game.clubs)
    .toSorted(bySportingLevel)
    .map((club) => {
      const owned = holdings.get(club.id);
      if (!owned) return { kind: "missing", club };
      const { bestRarity: rarity, copies } = owned;
      return {
        kind: "card",
        club,
        rarity,
        count: copies[rarity] ?? 0,
        copies,
        isNew: newCards.has(`${club.id}:${rarity}`),
      };
    });
}
