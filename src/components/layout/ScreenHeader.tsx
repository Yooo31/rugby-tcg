import { ArrowLeft } from "lucide-react";
import { RoundLink } from "@/components/ui/round-button";

/** Écrans d'où l'on ouvre une page, et où son bouton Retour ramène. */
const BACK = {
  "/": "Retour aux boosters",
  "/club": "Retour à Mon club",
  "/boutique": "Retour à la boutique",
  "/compte": "Retour au compte",
} as const;

interface ScreenHeaderProps {
  readonly title: string;
  readonly back: keyof typeof BACK;
}

/** En-tête commun des pages : un bouton Retour et le titre. */
export function ScreenHeader({ title, back }: ScreenHeaderProps) {
  return (
    <header className="flex items-center gap-3">
      <RoundLink icon={ArrowLeft} href={back} label={BACK[back]} />
      <h1 className="min-w-0 text-3xl font-extrabold normal-case">{title}</h1>
    </header>
  );
}
