"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useToast } from "@/components/ui/toast";
import type { PulledCard } from "@/domain";
import { CardCosmeticsProvider } from "@/features/cards";
import { useGame, type OpenedBooster } from "@/features/game";
import { WelcomePromptProvider } from "@/features/rewards";
import { prepareSounds } from "@/lib/sounds";
import { useOpeningShow } from "../hooks/useOpeningShow";
import { usePackScene, type PackStand } from "../hooks/usePackScene";
import { OPENING_SOUNDS, rarestLast } from "../lib/best-pull";
import {
  drawRequest,
  requestVariant,
  type BoosterRequest,
} from "../lib/booster-request";
import type { PackVariant } from "../lib/pack-variant";
import { OpeningStage, type OpeningStep } from "./OpeningStage";
import { StoredCardsProvider } from "./StoredCards";

interface OpenOptions {
  /**
   * Appelé une fois, quand le joueur a rangé ses cartes et que le plein écran
   * est fermé : toutes les cartes tirées, boosters enchaînés compris. Jamais
   * après un refus, ni si le joueur a changé de page entre-temps.
   */
  readonly onStored?: (cards: readonly PulledCard[]) => void;
}

interface BoosterOpening {
  /**
   * Ouvre un booster en plein écran, du tirage au rangement. Sans effet si une
   * ouverture est déjà en cours ; un refus du serveur est expliqué au joueur.
   */
  readonly open: (request: BoosterRequest, options?: OpenOptions) => void;
}

/** Ce que l'écran Boosters partage en plus avec l'ouverture. */
interface PackDisplay {
  readonly lend: (stand: PackStand | null) => void;
  readonly cover: (isCovered: boolean) => void;
  readonly standing: PackStand | null;
  readonly isOpening: boolean;
}

const OpeningContext = createContext<(BoosterOpening & PackDisplay) | null>(
  null,
);

/** Une ouverture, du premier toucher au rangement, boosters enchaînés compris. */
interface Session extends OpenOptions {
  readonly request: BoosterRequest;
  readonly startsInOverlay: boolean;
  readonly step: OpeningStep;
  /** Cartes tirées depuis le début. */
  readonly cards: readonly PulledCard[];
}

/**
 * L'ouverture de boosters, pour tout écran du jeu (`useBoosterOpening`). À
 * placer une fois dans le layout : il possède le plein écran et la scène 3D.
 */
export function BoosterOpeningProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const game = useGame();
  const player = game.status === "ready" ? game : null;
  const toast = useToast();
  const pack = usePackScene(player?.cosmetics.equipped["card-back"] ?? null);
  const [session, setSession] = useState<Session | null>(null);
  /** Un tirage est demandé : un second toucher ne dépense pas un autre booster. */
  const isDrawing = useRef(false);
  /** Élément à qui rendre le clavier à la sortie. */
  const opener = useRef<Element | null>(null);

  const moveTo = (step: OpeningStep) =>
    setSession((last) => (last ? { ...last, step } : last));

  const draw = async (
    next: Omit<Session, "step">,
    previous: Session | null,
  ) => {
    if (!player || isDrawing.current) return;
    isDrawing.current = true;
    // Pendant le toucher : le navigateur refuserait le son plus tard.
    prepareSounds(...OPENING_SOUNDS);
    pack.want(requestVariant(next.request));
    setSession({ ...next, step: { name: "opening", opened: null } });
    try {
      const { cards, special } = await drawRequest(player, next.request);
      const opened: OpenedBooster = { cards: rarestLast(cards), special };
      setSession({
        ...next,
        cards: [...next.cards, ...opened.cards],
        step: { name: "opening", opened },
      });
    } catch (error) {
      // Rien n'est perdu : l'écran appelant, ou le résumé d'avant.
      setSession(previous);
      toast.fail(error);
    } finally {
      isDrawing.current = false;
    }
  };

  const open: BoosterOpening["open"] = (request, { onStored } = {}) => {
    if (session) return;
    if (!isDrawing.current) opener.current = document.activeElement;
    const startsInOverlay = pack.standing?.variant !== requestVariant(request);
    void draw({ request, onStored, startsInOverlay, cards: [] }, null);
  };

  const store = () => {
    setSession(null);
    // Le plein écran se ferme d'abord ; le clavier reprend là où il était.
    requestAnimationFrame(() => {
      if (opener.current instanceof HTMLElement) opener.current.focus();
      session?.onStored?.(session.cards);
    });
  };

  // Retour du navigateur pendant le résumé : il ne suit pas sur l'autre page.
  const pathname = usePathname();
  const leave = useEffectEvent(() =>
    setSession((last) => (last?.step.name === "summary" ? null : last)),
  );
  useEffect(() => () => leave(), [pathname]);

  const step = session?.step ?? null;
  const isOpening = step?.name === "opening";
  const variant = session ? requestVariant(session.request) : "general";
  const { screenRef, hasTakenOff } = useOpeningShow({
    pack,
    variant,
    isOpening,
    opened: isOpening ? step.opened : null,
    startsInOverlay: session?.startsInOverlay ?? false,
    onDone: () => {
      if (isOpening && step.opened)
        moveTo({ name: "reveal", opened: step.opened });
    },
  });
  const isOverlayOpen =
    session !== null && (!isOpening || session.startsInOverlay || hasTakenOff);

  const { comeBack, lend, cover, standing } = pack;
  useEffect(() => {
    if (!isOverlayOpen) comeBack();
  }, [isOverlayOpen, comeBack]);

  return (
    <OpeningContext value={{ open, lend, cover, standing, isOpening }}>
      <StoredCardsProvider isOpening={session !== null}>
        <WelcomePromptProvider isBusy={session !== null}>
          {children}
        </WelcomePromptProvider>
      </StoredCardsProvider>
      {player ? (
        <CardCosmeticsProvider equipped={player.cosmetics.equipped}>
          <OpeningStage
            game={player}
            request={session?.request ?? null}
            step={step}
            variant={variant}
            screenRef={screenRef}
            isOverlayOpen={isOverlayOpen}
            hasTakenOff={hasTakenOff}
            has3D={pack.isAway}
            onSkip={pack.skip}
            onRevealed={(opened) => moveTo({ name: "summary", opened })}
            onAgain={() => {
              if (session)
                void draw({ ...session, startsInOverlay: true }, session);
            }}
            onStore={store}
          />
        </CardCosmeticsProvider>
      ) : null}
    </OpeningContext>
  );
}

function useOpeningContext() {
  const context = use(OpeningContext);
  if (!context)
    throw new Error(
      "useBoosterOpening doit être utilisé sous <BoosterOpeningProvider>.",
    );
  return context;
}

/** Ouvre un booster depuis n'importe quel écran du jeu. */
export function useBoosterOpening(): BoosterOpening {
  const { open } = useOpeningContext();
  return { open };
}

/** Un booster est en route : ni le choix ni le bouton ne doivent changer. */
export function useIsOpening(): boolean {
  return useOpeningContext().isOpening;
}

/**
 * Prête à la scène 3D une place de l'écran (`ref`) pour y poser ce sachet au
 * repos. `isLive` : elle y est ; sinon, c'est à l'image de se montrer.
 */
export function usePackStand({
  variant,
  isSettled,
  isCovered,
}: {
  readonly variant: PackVariant;
  /** La place ne bouge plus : la scène peut s'y poser. */
  readonly isSettled: boolean;
  /** Un panneau la couvre : la scène cesse de dessiner. */
  readonly isCovered: boolean;
}) {
  const { lend, cover, standing } = useOpeningContext();
  const [box, setBox] = useState<HTMLElement | null>(null);
  const stand = useMemo(
    () => (box && isSettled ? { box, variant } : null),
    [box, isSettled, variant],
  );

  // Écran quitté mais gardé en mémoire (`<Activity>`) : il rend la scène.
  useEffect(() => {
    if (!stand) return;
    lend(stand);
    return () => lend(null);
  }, [stand, lend]);
  useEffect(() => {
    cover(isCovered);
    return () => cover(false);
  }, [isCovered, cover]);

  return { ref: setBox, isLive: stand !== null && standing === stand };
}
