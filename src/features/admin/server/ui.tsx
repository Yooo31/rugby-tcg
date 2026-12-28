import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Blocs communs aux pages d'administration. */
export function Section({
  title,
  children,
  className,
}: {
  readonly title: string;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <section className={cn("panel flex flex-col gap-4 p-5", className)}>
      <h2 className="text-chalk-muted text-xl font-bold tracking-wider">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
}: {
  readonly label: string;
  readonly value: ReactNode;
}) {
  return (
    <div className="bg-surface-raised rounded-control flex flex-col gap-1 p-4">
      <dt className="text-chalk-muted text-sm">{label}</dt>
      <dd className="font-display text-3xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}
