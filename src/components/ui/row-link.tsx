import { ChevronRight, Download } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

const ROW =
  "bg-paper-tile shadow-key-paper flex min-h-12 items-center justify-between gap-3 rounded-2xl px-4 pt-1 pb-1.5 text-sm font-medium transition hover:brightness-95";

interface RowLinkProps {
  readonly href: string;
  /** Fichier à télécharger : jamais préchargé, contrairement à une page. */
  readonly download?: boolean;
  readonly children: ReactNode;
}

/** Ligne de papier qui mène ailleurs (réglages du compte). */
export function RowLink({ href, download = false, children }: RowLinkProps) {
  const Icon = download ? Download : ChevronRight;
  const content = (
    <>
      <span className="flex min-w-0 items-center gap-2">{children}</span>
      <Icon aria-hidden className="text-ink-muted size-5 shrink-0" />
    </>
  );
  return download ? (
    <a href={href} download className={ROW}>
      {content}
    </a>
  ) : (
    <Link href={href} className={ROW}>
      {content}
    </Link>
  );
}
