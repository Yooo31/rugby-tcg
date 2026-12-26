"use client";

import { Map, UserRound, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { CountBadge } from "@/components/ui/count-badge";
import { newCardsText } from "@/components/ui/new-cards";
import { cn } from "@/lib/utils";

interface Tab {
  readonly href: string;
  readonly label: string;
  /** `null` : l'onglet central porte le sachet. */
  readonly icon: LucideIcon | null;
  /** Pages ouvertes depuis cet onglet : il reste allumé. */
  readonly sections: readonly string[];
}

const BOOSTERS_PATH = "/";
const CLUB_PATH = "/club";

const TABS: readonly Tab[] = [
  { href: "/tour", label: "Le Tour", icon: Map, sections: [] },
  { href: BOOSTERS_PATH, label: "Boosters", icon: null, sections: [] },
  {
    href: CLUB_PATH,
    label: "Mon club",
    icon: UserRound,
    sections: ["/saison", "/classement", "/compte"],
  },
];

/** Taille d'origine de l'image du sachet, réduite par le style. */
const PACK_IMAGE = { src: "/boosters/general.webp", width: 460, height: 807 };

const isUnder = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

function currentState(pathname: string, tab: Tab): "page" | "true" | undefined {
  if (pathname === tab.href) return "page";
  return tab.sections.some((section) => isUnder(pathname, section))
    ? "true"
    : undefined;
}

/**
 * - `scene` : plein écran fixe, rien ne défile, sous la barre du haut et
 *   au-dessus des onglets ;
 * - `book` : le classeur, plein écran sans barre ni onglets ;
 * - `page` : une page qui défile (boutique, compte…).
 */
type Layout = "scene" | "book" | "page";

const SCENE_PATHS: readonly string[] = ["/", "/tour", CLUB_PATH];
const BOOK_PATH = "/classeur";

function layoutOf(pathname: string): Layout {
  if (isUnder(pathname, BOOK_PATH)) return "book";
  return SCENE_PATHS.includes(pathname) ? "scene" : "page";
}

/**
 * Cadre fixe des scènes. Ses marges tiennent le contenu hors des barres et des
 * encoches ; un décor en `absolute inset-0` les ignore et couvre tout. C'est un
 * conteneur de taille : `100cqh` et `100cqw` y valent la place utile.
 */
const FRAME =
  "[container:scene/size] absolute inset-x-0 top-0 overflow-hidden pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]";

const MAIN: Record<Layout, string> = {
  scene: cn(FRAME, "bottom-(--tabs-height) pt-(--hud-height)"),
  book: cn(
    FRAME,
    "bottom-0 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]",
  ),
  page: "mx-auto max-w-6xl px-4 pt-4 pb-[calc(var(--tabs-height)+1.5rem)] sm:px-6 md:pb-16",
};

interface AppShellProps {
  readonly children: ReactNode;
  /** Boosters à ouvrir, affichés sous le sachet de l'onglet central. */
  readonly boosters?: number;
  /** Cartes pas encore vues dans le classeur : pastille de Mon club. */
  readonly newCards?: number;
  /** Barre du haut : progression à gauche, lingots à droite. */
  readonly hud?: ReactNode;
}

/** Coquille du jeu : barre du haut, écran, trois onglets. */
export function AppShell({
  children,
  boosters = 0,
  newCards = 0,
  hud,
}: AppShellProps) {
  const pathname = usePathname();
  const layout = layoutOf(pathname);
  // Toucher l'onglet déjà ouvert ramène à son écran de départ (comme dans les
  // applications mobiles) : on remonte le contenu, ce qui efface son état
  // (par exemple le récapitulatif d'un booster).
  const [screenKey, setScreenKey] = useState(0);

  return (
    <div
      className={
        layout === "page"
          ? // La barre du haut réserve déjà l'encoche, comme `body`.
            "-mt-[env(safe-area-inset-top)] min-h-dvh"
          : "bg-scene fixed inset-x-0 top-0 h-dvh overflow-hidden"
      }
    >
      {layout === "page" ? (
        <div aria-hidden className="pitch-ground fixed inset-0 -z-10" />
      ) : null}
      {layout === "book" ? null : (
        <header
          className={cn(
            "pointer-events-none top-0 z-30 flex h-(--hud-height) items-end justify-between gap-2 pr-[max(0.75rem,env(safe-area-inset-right))] pb-1.5 pl-[max(0.75rem,env(safe-area-inset-left))] *:pointer-events-auto",
            layout === "page"
              ? "from-scene sticky bg-linear-to-b from-70% to-transparent"
              : "absolute inset-x-0",
          )}
        >
          {hud}
        </header>
      )}

      <main key={screenKey} className={MAIN[layout]}>
        {children}
      </main>

      {layout === "book" ? null : (
        <TabBar
          pathname={pathname}
          boosters={boosters}
          newCards={newCards}
          onReselect={() => setScreenKey((key) => key + 1)}
        />
      )}
    </div>
  );
}

/** Onglets : en bas sur téléphone, au milieu de la barre du haut sur grand écran. */
function TabBar({
  pathname,
  boosters,
  newCards,
  onReselect,
}: {
  readonly pathname: string;
  readonly boosters: number;
  readonly newCards: number;
  /** L'onglet déjà ouvert vient d'être touché. */
  readonly onReselect: () => void;
}) {
  return (
    <nav
      aria-label="Navigation principale"
      className="bg-tabs fixed inset-x-0 bottom-0 z-40 h-(--tabs-height) pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_0_var(--color-line)] max-md:in-data-[tabs=hidden]:invisible md:inset-x-auto md:top-0 md:bottom-auto md:left-1/2 md:h-(--hud-height) md:-translate-x-1/2 md:bg-transparent md:pt-[max(0.75rem,env(safe-area-inset-top))] md:pb-1.5 md:shadow-none"
    >
      <ul className="md:bg-hud mx-auto grid h-full max-w-lg grid-cols-3 md:rounded-full md:px-2">
        {TABS.map((tab) => {
          const { href, label, icon: Icon } = tab;
          const count = href === BOOSTERS_PATH ? boosters : 0;
          const unseen = href === CLUB_PATH ? newCards : 0;
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={pathname === href ? onReselect : undefined}
                aria-current={currentState(pathname, tab)}
                className="group font-display text-chalk-muted aria-[current]:text-chalk relative flex h-full flex-col items-center justify-center gap-1 text-[1.0625rem] leading-none font-bold transition-colors md:flex-row md:gap-2 md:px-6"
              >
                <span
                  aria-hidden
                  className="bg-pitch absolute inset-x-1/4 top-0 hidden h-1 rounded-b group-aria-[current]:block md:top-auto md:bottom-0 md:rounded-t md:rounded-b-none"
                />
                {Icon ? (
                  <span className="relative">
                    <Icon aria-hidden className="size-7 md:size-5" />
                    <CountBadge count={unseen} className="-top-1.5 -right-4" />
                  </span>
                ) : (
                  <Image
                    {...PACK_IMAGE}
                    alt=""
                    unoptimized
                    loading="eager"
                    className="relative -mt-8 h-auto w-9 -rotate-6 drop-shadow-lg md:mt-0 md:w-4.5"
                  />
                )}
                <span className="whitespace-nowrap">
                  {label}
                  {count > 0 ? (
                    <>
                      {" "}
                      <span className="text-pitch tabular-nums">
                        {count}
                      </span>{" "}
                      <span className="sr-only">à ouvrir</span>
                    </>
                  ) : null}
                  {unseen > 0 ? (
                    <>
                      {" "}
                      <span className="sr-only">{newCardsText(unseen)}</span>
                    </>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
