"use client";

import { X } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  type CSSProperties,
  type Ref,
  type RefObject,
} from "react";
import { useHiddenHud, useHiddenTabs } from "@/components/layout/useHiddenTabs";
import { AsyncButton } from "@/components/ui/async-button";
import { gainText, IngotAmount } from "@/components/ui/reward";
import { RoundButton } from "@/components/ui/round-button";
import { SoundButton } from "@/components/ui/sound-toggle";
import { useModalDialog } from "@/components/ui/use-modal-dialog";
import { albumClubs, albumReward, type Album, type Club } from "@/domain";
import { ClubCrest } from "@/features/cards";
import type { ReadyGame } from "@/features/game";
import { prefersReducedMotion } from "@/lib/motion";
import { playSound } from "@/lib/sounds";
import { cn } from "@/lib/utils";
import { regionElement } from "../lib/region-element";
import styles from "./Tour.module.css";

/** Blasons réunis : au-delà, ils mangeraient la place du territoire. */
const MAX_CRESTS = 16;
/** Plus long, un titre passerait sur trois lignes et couvrirait la région. */
const LONG_TITLE = 20;
/** Trois coups brefs, un long : la corne de fin de match, en millisecondes. */
const VIBRATION = [50, 50, 50, 50, 160];

interface FeastProps {
  readonly game: ReadyGame;
  readonly album: Album;
  /** Une autre fête suit : l'annonce du gain cacherait son titre. */
  readonly isLast: boolean;
  /** Bas de l'écran : la région se cadre au-dessus. */
  readonly ref: Ref<HTMLDivElement>;
  /** Fermée sans prendre la récompense. */
  readonly onClose: () => void;
  /** Où rendre le clavier, faute de région, quand la fête quitte l'écran. */
  readonly fallbackRef: RefObject<HTMLElement | null>;
}

/** La fête d'un album au complet : son territoire, ses blasons, sa récompense. */
export function Feast({
  game,
  album,
  isLast,
  ref,
  onClose,
  fallbackRef,
}: FeastProps) {
  const dialogProps = useModalDialog(true, onClose);
  useHiddenTabs(true);
  useHiddenHud(true);
  const { rule } = album;
  const clubs = albumClubs(album, game.clubs);
  const reward = albumReward(clubs.length);
  const isRegion = rule.type === "region";

  // La fête emporte le clavier avec elle : il reprend sur le territoire fêté.
  const leave = useEffectEvent(() => {
    const place =
      rule.type === "region" ? regionElement(rule.region) : fallbackRef.current;
    place?.focus({ preventScroll: true });
  });
  useEffect(() => () => leave(), []);
  useEffect(() => playSound("album"), []);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    // Certains navigateurs n'ont pas de vibreur (iPhone, ordinateur).
    navigator.vibrate?.(VIBRATION);
  }, []);

  const claim = async () => {
    try {
      await game.claimAlbumReward(album.id);
    } catch (error) {
      // Prise ailleurs, peut-être : on relit l'état, sans gêner s'il ne répond pas.
      await game.refresh().catch(() => undefined);
      throw error;
    }
  };

  return (
    <dialog
      {...dialogProps}
      aria-label={`${album.title} au complet`}
      className="text-chalk fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent backdrop:bg-transparent"
    >
      <div
        data-whole={isRegion ? undefined : ""}
        className={`absolute inset-0 text-center ${styles.feast}`}
      >
        <Confetti />
        <h2
          className={cn(
            "text-gold-light px-16 pt-[calc(env(safe-area-inset-top)+2rem)] leading-[0.95] font-extrabold normal-case",
            album.title.length > LONG_TITLE ? "text-panel" : "text-feast",
            styles.pop,
          )}
        >
          {album.title}
          <span className="text-chalk mt-1.5 block text-xl leading-tight font-bold">
            au complet !
          </span>
        </h2>
        {/* Sans région à montrer, les blasons prennent la scène. */}
        {isRegion ? null : (
          <Crests
            clubs={clubs}
            className="absolute inset-x-5 top-[48%] mx-auto max-w-sm -translate-y-1/2 [--crest:min(3.5rem,8.5dvh)]"
          />
        )}
        <div
          ref={ref}
          className="absolute inset-x-0 bottom-0 mx-auto flex max-w-md flex-col items-center gap-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        >
          {isRegion ? (
            <Crests clubs={clubs} className="[--crest:2.5rem]" />
          ) : null}
          <p>
            {clubs.length > 1
              ? `Vos ${clubs.length} clubs sont réunis.`
              : "Son club est à vous."}
          </p>
          <AsyncButton
            size="lg"
            block
            onAction={claim}
            pendingLabel="Récupération…"
            doneSound="reward"
            doneMessage={isLast ? gainText(reward) : undefined}
          >
            Prendre <IngotAmount amount={reward.ingots} />
            {reward.boosters > 0
              ? ` + ${reward.boosters} booster${reward.boosters > 1 ? "s" : ""}`
              : null}
          </AsyncButton>
        </div>
        <SoundButton className="absolute top-[max(0.75rem,env(safe-area-inset-top))] left-[max(0.75rem,env(safe-area-inset-left))]" />
        {/* Après le bouton principal : c'est lui qui reçoit le clavier. */}
        <RoundButton
          icon={X}
          label="Plus tard"
          onClick={onClose}
          className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))]"
        />
      </div>
    </dialog>
  );
}

function Crests({
  clubs,
  className,
}: {
  readonly clubs: readonly Club[];
  /** Taille d'un blason (`--crest`) et place de la liste. */
  readonly className: string;
}) {
  return (
    <ul
      aria-hidden
      className={cn("flex flex-wrap justify-center gap-2", className)}
    >
      {clubs.slice(0, MAX_CRESTS).map((club, order) => (
        <li
          key={club.id}
          className={cn("w-(--crest)", styles.pop)}
          style={{ "--order": order } as CSSProperties}
        >
          <ClubCrest club={club} />
        </li>
      ))}
    </ul>
  );
}

const CONFETTI_COUNT = 34;
const CONFETTI_COLORS = [
  "bg-gold",
  "bg-pitch",
  "bg-stand-warm",
  "bg-chalk",
  "bg-rarity-rare",
];

/** Dispersés sans hasard : le rendu reste le même d'une fois à l'autre. */
const CONFETTI = Array.from({ length: CONFETTI_COUNT }, (_, index) => ({
  color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
  style: {
    left: `${(index * 37) % 100}%`,
    "--drift": `${((index % 7) - 3) * 14}px`,
    animationDelay: `${((index * 0.41) % 3.4).toFixed(2)}s`,
  } as CSSProperties,
}));

function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none">
      {CONFETTI.map(({ color, style }, index) => (
        <i
          key={index}
          className={`${styles.confetti} ${color}`}
          style={style}
        />
      ))}
    </div>
  );
}
