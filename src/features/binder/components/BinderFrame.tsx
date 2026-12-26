import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { RoundLink } from "@/components/ui/round-button";

/** Cadre du classeur : le retour reste en haut, le contenu défile dessous. */
export function BinderFrame({
  back,
  actions,
  children,
}: {
  readonly back: { readonly href: string; readonly label: string };
  readonly actions?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col gap-3">
      <div className="flex items-center gap-2">
        <RoundLink icon={ChevronLeft} {...back} className="mr-auto" />
        {actions}
      </div>
      {/* Marge intérieure : les pastilles des cartes dépassent de la grille. */}
      <div className="-mx-2 min-h-0 flex-1 scrollbar-none overflow-y-auto px-2 pt-1 pb-6">
        {children}
      </div>
    </div>
  );
}
