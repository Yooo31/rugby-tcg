"use client";

import { Check, TriangleAlert } from "lucide-react";
import {
  createContext,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/** Le temps de lire une phrase courte. */
const TOAST_MS = 3500;

interface Toast {
  /** Deux annonces identiques de suite restent deux annonces. */
  readonly id: number;
  readonly text: string;
  readonly isError: boolean;
  /** Fenêtre modale ouverte : le reste de la page est muet pour les lecteurs d'écran. */
  readonly dialog: Element | null;
}

interface ToastActions {
  /** L'action a abouti : dire ce que le joueur a obtenu. */
  readonly confirm: (text: string) => void;
  readonly fail: (error: unknown) => void;
}

/** Sans `ToastProvider` (tests d'un composant seul), rien n'est annoncé. */
const SILENT: ToastActions = { confirm: () => {}, fail: () => {} };
const ToastContext = createContext<ToastActions>(SILENT);

export function useToast(): ToastActions {
  return use(ToastContext);
}

/** Annonce la réussite ou l'échec d'une action. */
export function ToastProvider({
  describeError,
  children,
}: {
  readonly describeError: (error: unknown) => string;
  readonly children: ReactNode;
}) {
  const [toast, setToast] = useState<Toast | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);

  const actions = useMemo<ToastActions>(() => {
    const show = (text: string, isError: boolean) =>
      setToast((last) => ({
        id: (last?.id ?? 0) + 1,
        text,
        isError,
        dialog: document.querySelector("dialog[open]"),
      }));
    return {
      confirm: (text) => show(text, false),
      fail: (error) => show(describeError(error), true),
    };
  }, [describeError]);

  useEffect(() => {
    if (!toast) return;
    // Au-dessus de tout, même d'une fenêtre modale déjà ouverte.
    bubbleRef.current?.showPopover?.();
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={actions}>
      {children}
      {/* Toujours présent : un lecteur d'écran n'annonce que ce qui change. */}
      <p role="status" className="sr-only">
        {toast?.dialog ? null : toast?.text}
      </p>
      {toast?.dialog
        ? createPortal(
            <p key={toast.id} role="alert" className="sr-only">
              {toast.text}
            </p>,
            toast.dialog,
          )
        : null}
      {toast ? (
        <div
          key={toast.id}
          ref={bubbleRef}
          popover="manual"
          aria-hidden
          className={cn(
            "bg-surface-raised text-chalk ease-out-expo pointer-events-none fixed inset-x-0 z-50 m-0 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-full border px-5 py-3 text-sm font-medium shadow-2xl shadow-black transition duration-300 starting:opacity-0",
            // Jamais sur les boutons : au-dessus des onglets dans la page, en haut
            // sur une fenêtre, dont les actions sont en bas.
            toast.dialog
              ? "top-[calc(0.75rem+env(safe-area-inset-top))] bottom-auto starting:-translate-y-3"
              : "top-auto bottom-[calc(6.5rem+env(safe-area-inset-bottom))] md:bottom-8 starting:translate-y-3",
            toast.isError ? "border-danger/60" : "border-pitch/60",
          )}
        >
          {toast.isError ? (
            <TriangleAlert className="text-danger size-5 shrink-0" />
          ) : (
            <Check className="text-pitch size-5 shrink-0" />
          )}
          {toast.text}
        </div>
      ) : null}
    </ToastContext>
  );
}
