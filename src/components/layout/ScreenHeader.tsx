import { BackButton, type BackPath } from "./BackButton";

interface ScreenHeaderProps {
  readonly title: string;
  /** Où mène le bouton Retour quand on n'arrive pas d'un autre écran du jeu. */
  readonly back: BackPath;
}

/** En-tête commun des pages : un bouton Retour et le titre. */
export function ScreenHeader({ title, back }: ScreenHeaderProps) {
  return (
    <header className="flex items-center gap-3">
      <BackButton fallback={back} />
      <h1 className="min-w-0 text-3xl font-extrabold normal-case">{title}</h1>
    </header>
  );
}
