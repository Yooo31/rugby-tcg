"use client";

import { X } from "lucide-react";
import { useId, type ReactNode } from "react";
import { RoundButton } from "./round-button";
import { useModalDialog } from "./use-modal-dialog";

interface PaperSheetProps {
  readonly title: string;
  readonly isOpen: boolean;
  /** Croix, Échap, geste Retour ou toucher hors du panneau. */
  readonly onClose: () => void;
  /** Action principale, toujours visible sous le contenu qui défile. */
  readonly footer?: ReactNode;
  /** Le panneau s'ouvre sans geste du joueur (voir `useModalDialog`). */
  readonly opensItself?: boolean;
  readonly children: ReactNode;
}

/**
 * Panneau de papier crème, commun à tout le jeu : il monte du bas de l'écran
 * sur téléphone et se pose au centre sur grand écran. Le contenu n'est monté
 * qu'ouvert ; il s'écrit en `text-ink` et `text-ink-muted`.
 */
export function PaperSheet({
  title,
  isOpen,
  onClose,
  footer,
  opensItself,
  children,
}: PaperSheetProps) {
  const dialogProps = useModalDialog(isOpen, onClose, opensItself);
  const titleId = useId();

  return (
    <dialog
      {...dialogProps}
      aria-labelledby={titleId}
      className="text-ink ease-out-expo m-0 mx-auto mt-auto max-h-none w-full max-w-lg overflow-visible bg-transparent text-left transition duration-300 backdrop:bg-black/65 md:my-auto starting:open:translate-y-full md:starting:open:translate-y-8 md:starting:open:opacity-0"
    >
      {isOpen ? (
        <div className="bg-paper rounded-t-sheet md:rounded-b-sheet flex max-h-[88dvh] flex-col">
          <header className="border-paper-line mx-5 flex items-center gap-3 border-b-2 border-dashed pt-4 pb-3">
            <h2
              id={titleId}
              className="text-panel flex-1 font-bold normal-case"
            >
              {title}
            </h2>
            <RoundButton icon={X} label="Fermer" onClick={onClose} />
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            {children}
          </div>
          <div className="px-5 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))] empty:h-[env(safe-area-inset-bottom)] empty:p-0">
            {footer}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
