import {
  albumProgress,
  albumRewardStatus,
  clubMatchesRule,
  ownedClubIds,
  type Album,
  type AlbumRule,
  type PulledCard,
} from "@/domain";
import type { ReadyGame } from "@/features/game";

type AlbumGame = Pick<
  ReadyGame,
  "albums" | "clubs" | "collection" | "claimedAlbumIds"
>;

/**
 * Albums qui se fêtent, du plus petit au plus grand. Un département, trop vite
 * terminé, attend sans bruit dans Récompenses.
 */
const FESTIVE_RULES: readonly AlbumRule["type"][] = [
  "region",
  "division",
  "all",
];

/** L'album est au complet et sa récompense n'a pas été prise. */
export function isClaimable(album: Album, game: AlbumGame): boolean {
  const progress = albumProgress(
    album,
    game.clubs,
    ownedClubIds(game.collection),
  );
  return (
    albumRewardStatus(album.id, progress, game.claimedAlbumIds) === "claimable"
  );
}

/**
 * Albums que ces cartes viennent de terminer : au complet, avec un club qui
 * manquait encore. Ceux que le joueur a terminés avant ne se fêtent pas.
 */
export function finishedAlbums(
  cards: readonly PulledCard[],
  game: AlbumGame,
): Album[] {
  const pulled = new Set(
    cards.filter(({ isNewClub }) => isNewClub).map(({ clubId }) => clubId),
  );
  const newClubs = game.clubs.filter(({ id }) => pulled.has(id));
  return FESTIVE_RULES.flatMap((type) =>
    game.albums.filter(
      (album) =>
        album.rule.type === type &&
        newClubs.some((club) => clubMatchesRule(club, album.rule)) &&
        isClaimable(album, game),
    ),
  );
}
