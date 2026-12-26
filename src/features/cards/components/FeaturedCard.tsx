"use client";

import { Check, Shirt } from "lucide-react";
import { createContext, use, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cardKey, type Card } from "@/domain";
import { useFeaturedCard, type FeaturedCard } from "../hooks/useFeaturedCard";

const FeaturedCardContext = createContext<FeaturedCard | null>(null);

/** Carte à la une du joueur, pour toutes les fiches ouvertes sous ce fournisseur. */
export function FeaturedCardProvider({
  player,
  children,
}: {
  readonly player: Parameters<typeof useFeaturedCard>[0];
  readonly children: ReactNode;
}) {
  return (
    <FeaturedCardContext value={useFeaturedCard(player)}>
      {children}
    </FeaturedCardContext>
  );
}

/** « Accrocher au casier » ; rien hors du jeu d'un joueur. */
export function FeatureCardButton({ card }: { readonly card: Card }) {
  const featured = use(FeaturedCardContext);
  if (!featured) return null;
  const isFeatured =
    featured.card !== null && cardKey(featured.card) === cardKey(card);
  const Icon = isFeatured ? Check : Shirt;

  return (
    <Button
      variant="secondary"
      block
      // `aria-disabled` seul : le bouton garde le focus après le geste.
      aria-disabled={isFeatured}
      onClick={() => {
        if (!isFeatured) featured.feature(card);
      }}
      className="aria-disabled:opacity-70"
    >
      <Icon aria-hidden className="size-5" />
      {isFeatured ? "Dans votre casier" : "Accrocher au casier"}
    </Button>
  );
}
