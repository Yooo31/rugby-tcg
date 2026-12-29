import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Côté du logo à côté du nom, en pixels. */
const LOGO_SIZE = 44;

/** La marque des pages hors du jeu (connexion, textes légaux) : logo et nom. */
export function BrandLink({ className }: { readonly className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "font-display flex items-center gap-2 text-3xl font-extrabold tracking-wide uppercase",
        className,
      )}
    >
      <Image
        src="/icons/icon-192.png"
        alt=""
        width={LOGO_SIZE}
        height={LOGO_SIZE}
        loading="eager"
      />
      Rugby <span className="text-pitch">TCG</span>
    </Link>
  );
}
