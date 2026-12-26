import { Plus, Shield } from "lucide-react";
import Link from "next/link";
import { ProgressBar } from "@/components/ui/progress-bar";
import { IngotAmount } from "@/components/ui/reward";
import { bestCard, ownedClubIds } from "@/domain";
import { ClubCrest } from "@/features/cards";
import type { ReadyGame } from "../GameProvider";

const PILL =
  "bg-hud flex h-11.5 items-center rounded-full transition hover:brightness-125";

/** Barre du haut : clubs possédés à gauche, lingots à droite. */
export function GameHud({ game }: { readonly game: ReadyGame }) {
  const owned = ownedClubIds(game.collection).size;
  const total = game.clubs.length;
  const best = bestCard(game.collection, game.clubsById);
  const club = best && game.clubsById.get(best.clubId);

  return (
    <>
      <Link
        href="/classeur"
        className={`${PILL} w-49 min-w-0 shrink gap-2.5 pr-3.5 pl-2`}
      >
        <span aria-hidden className="w-7 shrink-0">
          {club ? (
            <ClubCrest club={club} />
          ) : (
            <Shield className="text-chalk-muted size-7" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="sr-only">Mon classeur : </span>
          <span className="font-display block text-lg leading-none font-bold whitespace-nowrap tabular-nums">
            {owned}
            <span className="text-chalk-muted text-sm"> / {total} clubs</span>
          </span>
          {/* La jauge répète le nombre : inutile de la lire en plus. */}
          <span aria-hidden>
            <ProgressBar
              ratio={total === 0 ? 0 : owned / total}
              label="Clubs collectionnés"
              className="mt-1 bg-white/15"
            />
          </span>
        </span>
      </Link>
      <Link
        href="/boutique"
        aria-label={`Boutique : ${game.ingots} lingots`}
        className={`${PILL} shrink-0 gap-2 pr-1.5 pl-3.5`}
      >
        <IngotAmount amount={game.ingots} className="text-xl" />
        <span className="bg-pitch text-night grid size-8.5 place-items-center rounded-full">
          <Plus aria-hidden strokeWidth={3.4} className="size-4.5" />
        </span>
      </Link>
    </>
  );
}
