import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "font-display inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-5 pb-1 text-lg leading-tight font-bold transition duration-100 select-none active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-40 aria-busy:pointer-events-none disabled:aria-busy:opacity-100",
  {
    variants: {
      variant: {
        primary:
          "bg-pitch text-night shadow-key-pitch active:shadow-key-pitch-down hover:brightness-110",
        secondary:
          "bg-turf text-chalk shadow-key-turf active:shadow-key-turf-down hover:brightness-110",
        ghost: "text-chalk-muted hover:text-chalk hover:bg-surface-raised",
      },
      size: {
        md: "",
        lg: "min-h-14 rounded-2xl px-7 text-2xl",
      },
      block: {
        true: "w-full",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonStyleProps = VariantProps<typeof buttonVariants>;

export function Button({
  className,
  variant,
  size,
  block,
  ...props
}: ComponentProps<"button"> & ButtonStyleProps) {
  return (
    <button
      type="button"
      className={cn(buttonVariants({ variant, size, block }), className)}
      {...props}
    />
  );
}

/** Lien de navigation qui a l'apparence d'un bouton. */
export function ButtonLink({
  className,
  variant,
  size,
  block,
  ...props
}: ComponentProps<typeof Link> & ButtonStyleProps) {
  return (
    <Link
      className={cn(buttonVariants({ variant, size, block }), className)}
      {...props}
    />
  );
}
