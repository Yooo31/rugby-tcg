"use client";

import { usePathname, useRouter } from "next/navigation";
import { useBoosterOpening, useIsOpening } from "../components/BoosterOpening";
import { useStoredCards } from "../components/StoredCards";
import type { BoosterRequest } from "../lib/booster-request";

/** L'écran où les cartes rejoignent leur région. */
const TOUR_PATH = "/tour";

/**
 * Ouvre un booster depuis n'importe quel écran du jeu ; une fois rangées, les
 * cartes partent sur Le Tour, vers leur région. `isOpening` : un booster est en
 * route, le bouton doit le dire.
 */
export function useOpenAndStore() {
  const { open } = useBoosterOpening();
  const isOpening = useIsOpening();
  const { add } = useStoredCards();
  const router = useRouter();
  const pathname = usePathname();

  return {
    isOpening,
    open: (request: BoosterRequest) =>
      open(request, {
        onStored: (cards) => {
          add(cards);
          if (pathname !== TOUR_PATH) router.push(TOUR_PATH);
        },
      }),
  };
}
