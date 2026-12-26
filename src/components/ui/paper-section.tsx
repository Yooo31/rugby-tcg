import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Bloc de papier crème d'une page : un titre souligné de pointillés, un contenu. */
export function PaperSection({
  title,
  aside,
  className,
  children,
}: {
  readonly title: string;
  /** Précision courte, à droite du titre. */
  readonly aside?: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn("paper flex flex-col gap-3 p-4", className)}
    >
      <div className="border-paper-line flex items-baseline justify-between gap-3 border-b-2 border-dashed pb-2">
        <h2 id={titleId} className="text-[1.375rem] font-bold normal-case">
          {title}
        </h2>
        {aside ? (
          <p className="text-ink-muted shrink-0 text-sm">{aside}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
