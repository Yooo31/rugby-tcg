import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

interface TextFieldProps extends Omit<ComponentProps<"input">, "id"> {
  readonly label: string;
  readonly error?: string;
  /** Aide affichée sous le champ quand il n'y a pas d'erreur. */
  readonly hint?: string;
}

/** Champ de saisie avec son libellé, son aide et son message d'erreur reliés pour les lecteurs d'écran. */
export function TextField({
  label,
  error,
  hint,
  className,
  ...props
}: TextFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(
          "border-line-strong bg-night text-chalk placeholder:text-chalk-faint rounded-control min-h-12 border px-4 text-base transition",
          "on-paper:border-ink-muted on-paper:bg-paper-tile on-paper:text-ink",
          "focus-visible:border-pitch on-paper:focus-visible:border-turf on-paper:focus-visible:ring-2 on-paper:focus-visible:ring-turf focus-visible:outline-none",
          error && "border-danger on-paper:border-danger-ink",
          className,
        )}
        {...props}
      />
      {message ? (
        <p
          id={messageId}
          className={cn(
            "text-sm",
            error
              ? "text-danger on-paper:text-danger-ink"
              : "text-chalk-muted on-paper:text-ink-muted",
          )}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
