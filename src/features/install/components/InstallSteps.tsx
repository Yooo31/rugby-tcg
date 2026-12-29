import {
  EllipsisVertical,
  Menu,
  Share,
  SquarePlus,
  type LucideIcon,
} from "lucide-react";
import type { InstallGuide } from "../lib/install";

interface Step {
  readonly text: string;
  readonly icon?: LucideIcon;
}

/**
 * Sur iPhone, l'application installée ne reprend pas la connexion de Safari :
 * le dire évite au joueur de croire son compte perdu.
 */
const OPEN_IOS: Step = {
  text: "Ouvrez Rugby TCG depuis son icône, et reconnectez-vous une fois.",
};
const OPEN: Step = { text: "Ouvrez Rugby TCG depuis son icône." };
const ADD_IOS: Step = {
  text: "Choisissez « Sur l'écran d'accueil », puis « Ajouter ».",
  icon: SquarePlus,
};

const STEPS: Record<InstallGuide, readonly Step[]> = {
  "in-app": [
    { text: "Ouvrez le menu de cette page, en haut de l'écran." },
    { text: "Choisissez « Ouvrir dans le navigateur » (Safari ou Chrome)." },
    { text: "Connectez-vous : le jeu vous guidera pour la suite." },
  ],
  "ios-safari": [
    {
      text: "Dans Safari, touchez Partager. Vous ne le voyez pas ? Il est derrière « ··· ».",
      icon: Share,
    },
    ADD_IOS,
    OPEN_IOS,
  ],
  "ios-other": [
    { text: "Touchez Partager, près de l'adresse du site.", icon: Share },
    ADD_IOS,
    OPEN_IOS,
  ],
  samsung: [
    { text: "Ouvrez le menu du navigateur, en bas à droite.", icon: Menu },
    { text: "Choisissez « Ajouter la page à », puis « Écran d'accueil »." },
    OPEN,
  ],
  android: [
    {
      text: "Ouvrez le menu du navigateur, à côté de l'adresse.",
      icon: EllipsisVertical,
    },
    {
      text: "Choisissez « Ajouter à l'écran d'accueil » ou « Installer l'application ».",
    },
    OPEN,
  ],
};

/** Marche à suivre pour ajouter le jeu à l'écran d'accueil de ce téléphone. */
export function InstallSteps({ guide }: { readonly guide: InstallGuide }) {
  return (
    <ol className="text-ink-muted flex flex-col gap-2.5">
      {STEPS[guide].map(({ text, icon: Icon }, index) => (
        <li key={text} className="flex items-start gap-2">
          <span aria-hidden className="text-ink font-bold tabular-nums">
            {index + 1}.
          </span>
          <span className="flex-1 text-pretty">{text}</span>
          {Icon ? (
            <Icon aria-hidden className="text-ink size-6 shrink-0" />
          ) : null}
        </li>
      ))}
    </ol>
  );
}
