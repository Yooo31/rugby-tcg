"use client";

import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type MouseEvent,
} from "react";

/** Fenêtres ouvertes par le joueur, en ce moment. */
const openDialogs = new Set<HTMLDialogElement>();
const listeners = new Set<() => void>();

function track(dialog: HTMLDialogElement, isOpen: boolean): void {
  if (isOpen) openDialogs.add(dialog);
  else openDialogs.delete(dialog);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Une fenêtre est-elle ouverte ? Celles qui s'ouvrent seules ne comptent pas. */
export const useIsDialogOpen = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => openDialogs.size > 0,
    () => false,
  );

/**
 * Fenêtre modale native (`<dialog>`) pilotée par un état React : ouverte
 * quand `isOpen` est vrai, fermée sinon. Échap et un clic sur le fond
 * appellent `onClose`. À étaler sur le `<dialog>` : `<dialog {...props}>`.
 * `opensItself` : elle s'ouvre sans geste du joueur, et attend donc que les
 * autres soient fermées (`useIsDialogOpen`), sans se compter elle-même.
 */
export function useModalDialog(
  isOpen: boolean,
  onClose: () => void,
  opensItself = false,
) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !isOpen) return;
    if (!dialog.open) dialog.showModal();
    if (!opensItself) track(dialog, true);
    // Aussi quand Next.js met l'écran de côté (`<Activity>`) : une fenêtre
    // cachée mais restée modale rendrait la page suivante inerte.
    return () => {
      dialog.close();
      track(dialog, false);
    };
  }, [isOpen, opensItself]);

  return {
    ref,
    onClose: () => {
      // « close » arrive en différé : la fenêtre a pu être rouverte entre-temps.
      if (!ref.current?.open) onClose();
    },
    onClick: (event: MouseEvent<HTMLDialogElement>) => {
      // Un clic sur le fond (le <dialog> lui-même) ferme la fenêtre.
      if (event.target === event.currentTarget) onClose();
    },
  };
}
