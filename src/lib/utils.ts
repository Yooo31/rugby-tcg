import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Tailles de texte ajoutées dans `globals.css` : sinon prises pour des couleurs. */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["tab", "section", "panel", "feast", "summary", "struck"],
    },
  },
});

/** Fusionne des classes conditionnelles en résolvant les conflits Tailwind. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
