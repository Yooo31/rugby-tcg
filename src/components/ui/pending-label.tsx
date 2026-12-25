import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

/** Contenu d'un bouton qui attend le serveur : un témoin, et ce qui se passe. */
export function PendingLabel({ children }: { readonly children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin" />
      {children}
    </span>
  );
}
