"use client";

import { ArrowLeft } from "lucide-react";
import { createContext, use } from "react";
import { RoundButton, RoundLink } from "@/components/ui/round-button";

/**
 * L'écran affiché est-il celui par lequel le joueur est entré (lien, rechargement) ?
 * Alors l'historique ne contient peut-être rien du jeu. Fourni par `AppShell`.
 */
export const EntryContext = createContext(true);

/** Écrans où ramène le bouton Retour, faute d'historique dans le jeu. */
const BACK = {
  "/": "Retour aux boosters",
  "/club": "Retour à Mon club",
  "/boutique": "Retour à la boutique",
  "/compte": "Retour au compte",
} as const;

export type BackPath = keyof typeof BACK;

/**
 * Bouton Retour : il ramène d'où l'on vient, comme le geste du téléphone, et
 * l'écran quitté est tel qu'on l'a laissé ; sinon à l'écran `fallback`.
 */
export function BackButton({ fallback }: { readonly fallback: BackPath }) {
  const isEntry = use(EntryContext);
  if (isEntry)
    return (
      <RoundLink icon={ArrowLeft} href={fallback} label={BACK[fallback]} />
    );
  return (
    <RoundButton
      icon={ArrowLeft}
      label="Retour"
      onClick={() => window.history.back()}
    />
  );
}
