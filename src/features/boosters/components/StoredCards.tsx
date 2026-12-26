"use client";

import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { PulledCard } from "@/domain";

interface StoredCards {
  /** Cartes rangées par le joueur, que Le Tour n'a pas encore placées. */
  readonly cards: readonly PulledCard[];
  /** Une ouverture se joue par-dessus l'écran : elles attendent leur tour. */
  readonly isOpening: boolean;
  readonly add: (cards: readonly PulledCard[]) => void;
  /** Elles sont à leur place : revenir plus tard sur Le Tour ne rejoue rien. */
  readonly clear: () => void;
}

const NONE: readonly PulledCard[] = [];

const StoredCardsContext = createContext<StoredCards | null>(null);

/** Porte les cartes d'une ouverture jusqu'au Tour, d'un écran à l'autre. */
export function StoredCardsProvider({
  isOpening,
  children,
}: {
  readonly isOpening: boolean;
  readonly children: ReactNode;
}) {
  const [cards, setCards] = useState(NONE);
  const add = useCallback(
    (stored: readonly PulledCard[]) =>
      setCards((waiting) => [...waiting, ...stored]),
    [],
  );
  const clear = useCallback(() => setCards(NONE), []);
  const value = useMemo(
    () => ({ cards, isOpening, add, clear }),
    [cards, isOpening, add, clear],
  );
  return <StoredCardsContext value={value}>{children}</StoredCardsContext>;
}

export function useStoredCards(): StoredCards {
  const stored = use(StoredCardsContext);
  if (!stored)
    throw new Error(
      "useStoredCards doit être utilisé sous <BoosterOpeningProvider>.",
    );
  return stored;
}
