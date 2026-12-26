"use client";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { RoundButton, RoundLink } from "@/components/ui/round-button";
import { DEFAULT_COSMETICS, type Album } from "@/domain";
import { CardDialog, type CardDialogSelection } from "@/features/cards";
import type { ReadyGame } from "@/features/game";
import { cn } from "@/lib/utils";
import type { BinderSlot } from "../lib/slots";
import { AlbumPicker } from "./AlbumPicker";
import { AlbumThemeSurface } from "./AlbumTheme";
import styles from "./Binder.module.css";
import { BinderCell } from "./BinderCell";
import { BinderPages } from "./BinderPages";

const CARDS_PER_PAGE = 9;

interface BinderProps {
  readonly game: ReadyGame;
  /** Album ouvert ; `null` pour les dernières cartes. */
  readonly album: Album | null;
  readonly title: string;
  readonly subtitle: string;
  readonly slots: readonly BinderSlot[];
  /** Ce que l'on regarde : en changer ramène à la première page. */
  readonly view: string;
  /** Page sans aucun emplacement. */
  readonly empty?: ReactNode;
  /** Au pied de la couverture : la récompense de l'album. */
  readonly caption?: ReactNode;
  /** Entre les deux flèches. */
  readonly control?: ReactNode;
}

/** Le classeur ouvert : titre, pages de neuf cartes, flèches. Rien ne défile. */
export function Binder({
  game,
  album,
  title,
  subtitle,
  slots,
  view,
  empty,
  caption,
  control,
}: BinderProps) {
  const [position, setPosition] = useState({ view, page: 0 });
  const [selection, setSelection] = useState<CardDialogSelection | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const pagesRef = useRef<HTMLDivElement>(null);

  const pageCount = Math.max(1, Math.ceil(slots.length / CARDS_PER_PAGE));
  const page =
    position.view === view ? Math.min(position.page, pageCount - 1) : 0;

  const turn = (direction: 1 | -1) => {
    const next = page + direction;
    if (next < 0 || next >= pageCount) return;
    // La page tournée devient inerte : le focus reste dans le classeur.
    if (pagesRef.current?.contains(document.activeElement))
      pagesRef.current.focus({ preventScroll: true });
    setPosition({ view, page: next });
  };

  const onArrow = useEffectEvent((event: KeyboardEvent) => {
    // Une fenêtre ouverte garde ses touches.
    if (event.target instanceof Element && event.target.closest("dialog"))
      return;
    if (event.key === "ArrowRight") turn(1);
    if (event.key === "ArrowLeft") turn(-1);
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onArrow(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const theme = game.cosmetics.equipped["album-theme"];
  const isThemed = theme !== DEFAULT_COSMETICS["album-theme"];

  return (
    <>
      <div aria-hidden className={cn(styles.table, "absolute inset-0")} />
      <div className="relative mx-auto flex h-full max-w-lg flex-col gap-2.5">
        <header className="flex items-center gap-2">
          <RoundLink
            icon={ChevronLeft}
            href="/club"
            label="Retour à Mon club"
          />
          <AlbumThemeSurface
            theme={theme}
            className={cn(
              "min-w-0 flex-1 rounded-2xl p-0",
              !isThemed && "bg-paper",
            )}
          >
            <h1 className={cn("normal-case", !isThemed && "text-ink")}>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setIsPicking(true)}
                className="flex min-h-12 w-full items-center gap-1 rounded-2xl py-1 pr-3 pl-8"
              >
                <span className="min-w-0 flex-1 text-center">
                  <span className="block truncate text-xl leading-none font-extrabold">
                    {title}
                  </span>{" "}
                  <span
                    className={cn(
                      "mt-0.5 block truncate font-sans text-sm leading-tight font-semibold tracking-normal not-italic tabular-nums",
                      isThemed ? "text-(--album-muted)" : "text-ink-muted",
                    )}
                  >
                    {subtitle}
                  </span>
                </span>
                <ChevronDown aria-hidden className="size-5 shrink-0" />
                <span className="sr-only">, changer d&apos;album</span>
              </button>
            </h1>
          </AlbumThemeSurface>
        </header>

        <div className="relative flex min-h-0 flex-1 flex-col gap-1.5 py-2 pr-2 pl-1.5">
          {/* Couverture : le thème d'album équipé, sinon le cuir vert. */}
          <AlbumThemeSurface
            theme={theme}
            className={cn(
              "absolute inset-0 rounded-l-xl rounded-r-2xl shadow-2xl",
              !isThemed && "bg-tiles",
            )}
          />
          <div
            ref={pagesRef}
            tabIndex={-1}
            role="group"
            aria-label="Pages du classeur"
            className="relative min-h-0 flex-1 outline-none"
          >
            <BinderPages
              key={view}
              page={page}
              pageCount={pageCount}
              onTurn={turn}
              renderPage={(index) =>
                slots.length === 0 ? (
                  empty
                ) : (
                  <ul aria-label={`Page ${index + 1}`} className={styles.grid}>
                    {slots
                      .slice(
                        index * CARDS_PER_PAGE,
                        (index + 1) * CARDS_PER_PAGE,
                      )
                      .map((slot, position) => (
                        <li key={position} className="relative">
                          <BinderCell slot={slot} onSelect={setSelection} />
                        </li>
                      ))}
                  </ul>
                )
              }
            />
          </div>
          {caption ? <div className="relative">{caption}</div> : null}
        </div>

        <footer className="flex items-center justify-between gap-2">
          <PageButton
            icon={ChevronLeft}
            label="Page précédente"
            isDisabled={page === 0}
            onClick={() => turn(-1)}
          />
          <div className="flex items-center gap-3">
            {control}
            <p
              aria-live="polite"
              className="bg-hud font-display rounded-full px-3 py-1 text-lg font-bold tabular-nums"
            >
              <span aria-hidden>
                {page + 1} / {pageCount}
              </span>
              <span className="sr-only">
                Page {page + 1} sur {pageCount}
              </span>
            </p>
          </div>
          <PageButton
            icon={ChevronRight}
            label="Page suivante"
            isDisabled={page === pageCount - 1}
            onClick={() => turn(1)}
          />
        </footer>
      </div>

      <CardDialog selection={selection} onClose={() => setSelection(null)} />
      <AlbumPicker
        game={game}
        current={album}
        isOpen={isPicking}
        onClose={() => setIsPicking(false)}
      />
    </>
  );
}

/** Flèche : éteinte en bout de classeur, sans perdre le focus du clavier. */
function PageButton({
  isDisabled,
  ...props
}: Pick<
  React.ComponentProps<typeof RoundButton>,
  "icon" | "label" | "onClick"
> & { readonly isDisabled: boolean }) {
  return (
    <RoundButton
      {...props}
      aria-disabled={isDisabled}
      className="aria-disabled:opacity-40"
    />
  );
}
