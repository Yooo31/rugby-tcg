"use client";

import { Crown } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ODDS_PATH } from "@/lib/supabase/routes";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { Button } from "@/components/ui/button";
import { PendingLabel } from "@/components/ui/pending-label";
import { useToast } from "@/components/ui/toast";
import { GameGate, type OpenedBooster, type ReadyGame } from "@/features/game";
import { PanelButtons, type GamePanel } from "@/features/rewards";
import { BoosterReveal } from "./BoosterReveal";
import { BoosterStage } from "./BoosterStage";
import { BoosterSummary } from "./BoosterSummary";
import { BoosterOffers } from "./BoosterOffers";
import { BoosterPips } from "./BoosterPips";
import { rarestLast } from "../lib/best-pull";
import type { PackVariant } from "../lib/pack-variant";
import { LocalBoosterPanel } from "./LocalBoosterPanel";
import { NextBoosterCountdown } from "./NextBoosterCountdown";

type Phase =
  | { readonly step: "idle" }
  | {
      readonly step: "opening";
      readonly variant: PackVariant;
      /** Enchaînée depuis le résumé, sans repasser par la page. */
      readonly isChained: boolean;
      /** Tirage du serveur, `null` tant qu'on l'attend. */
      readonly opened: OpenedBooster | null;
    }
  | { readonly step: "reveal"; readonly opened: OpenedBooster }
  | { readonly step: "summary"; readonly opened: OpenedBooster };

export function BoosterScreen() {
  return <GameGate>{(game) => <BoosterFlow game={game} />}</GameGate>;
}

function BoosterFlow({ game }: { readonly game: ReadyGame }) {
  const [phase, setPhase] = useState<Phase>({ step: "idle" });
  const toast = useToast();
  const [hasFailed, setHasFailed] = useState(false);
  const [panel, setPanel] = useState<GamePanel | null>(null);
  const available = game.boosters.free + game.boosters.bonus;

  const openButton = useRef<HTMLButtonElement>(null);

  // Écran quitté (« Ma collection ») mais gardé en mémoire : au retour, on
  // retrouve la réserve, pas le résumé d'avant.
  useEffect(
    () => () =>
      setPhase((last) => (last.step === "summary" ? { step: "idle" } : last)),
    [],
  );

  const open = async (
    openWith: () => Promise<OpenedBooster> = game.openBooster,
    variant: PackVariant = "general",
    isChained = false,
  ) => {
    setHasFailed(false);
    setPhase({ step: "opening", variant, isChained, opened: null });
    try {
      const booster = await openWith();
      const opened = { ...booster, cards: rarestLast(booster.cards) };
      setPhase({ step: "opening", variant, isChained, opened });
    } catch (error) {
      // Le bouton régional est loin du sachet, où s'affiche l'échec.
      if (variant === "regional") toast.fail(error);
      else setHasFailed(true);
      setPhase({ step: "idle" });
    }
  };

  const goBack = () => {
    setPhase({ step: "idle" });
    // Le plein écran se ferme d'abord ; le clavier reprend là où il était.
    requestAnimationFrame(() => openButton.current?.focus());
  };

  const renderResult = () => {
    if (phase.step !== "reveal" && phase.step !== "summary") return null;
    const { opened } = phase;
    const showSummary = () => setPhase({ step: "summary", opened });
    const isOver = phase.step === "summary";
    return {
      label: isOver ? "Résumé du booster" : "Révélation des cartes",
      onEscape: isOver ? goBack : showSummary,
      content: (
        <BoosterReveal
          cards={opened.cards}
          special={opened.special}
          clubsById={game.clubsById}
          onDone={showSummary}
          summary={
            isOver
              ? (faceUp) => (
                  <BoosterSummary
                    cards={opened.cards}
                    special={opened.special}
                    clubsById={game.clubsById}
                    faceUp={faceUp}
                    remaining={available}
                    onOpenAnother={() =>
                      open(game.openBooster, "general", true)
                    }
                    onBack={goBack}
                  />
                )
              : null
          }
        />
      ),
    };
  };

  const isOpening = phase.step === "opening";
  const openedNow = isOpening ? phase.opened : null;
  /** Sachet en route : son bouton le dit, même loin du sachet à l'écran. */
  const opening = isOpening ? phase.variant : null;
  /** Un sachet régional ou VIP ne vient pas de la réserve : elle reste vide. */
  const isReserveEmpty = available === 0 && opening !== "general";
  const isSpent = available === 0 && !isOpening;

  return (
    // Provisoire : l'écran d'avant défile dans le cadre, jusqu'à sa refonte (#151).
    <div className="mx-auto flex h-full max-w-6xl scrollbar-none flex-col gap-5 overflow-y-auto pt-1 pb-6 sm:gap-8">
      <ScreenHeader eyebrow="Boosters" title="Coup d'envoi">
        <BoosterPips stock={game.boosters} className="mb-2" />
      </ScreenHeader>

      <div className="relative flex flex-col items-center gap-5 sm:gap-8 sm:pt-2">
        <PanelButtons
          game={game}
          open={panel}
          onOpenChange={setPanel}
          className="absolute top-2 right-1 z-10"
        />
        <BoosterStage
          variant={isOpening ? phase.variant : "general"}
          isSpent={isSpent}
          isOpening={isOpening}
          opened={openedNow}
          startsInOverlay={isOpening && phase.isChained}
          result={renderResult()}
          onOpen={() => open()}
          onDone={() => {
            if (openedNow) setPhase({ step: "reveal", opened: openedNow });
          }}
        />

        <div className="flex w-full max-w-xs flex-col items-center gap-3 text-center">
          {/* Entre le sachet et le bouton : visible sans défiler. */}
          {hasFailed ? (
            <p role="alert" className="text-danger text-sm">
              L&apos;ouverture a échoué. Réessayez.
            </p>
          ) : null}
          {isReserveEmpty ? (
            <h2 className="text-2xl font-bold">Réserve vide</h2>
          ) : (
            <Button
              ref={openButton}
              size="lg"
              block
              onClick={() => open()}
              disabled={isOpening}
              aria-busy={opening === "general"}
            >
              {opening === "general" ? (
                <PendingLabel>Ouverture…</PendingLabel>
              ) : (
                "Ouvrir le booster"
              )}
            </Button>
          )}

          {game.vip.booster.status === "ready" ? (
            <Button
              size="lg"
              block
              variant="secondary"
              onClick={() => open(game.openVipBooster, "vip")}
              disabled={isOpening}
              aria-busy={opening === "vip"}
              className="border-gold/60 text-gold"
            >
              {opening === "vip" ? (
                <PendingLabel>Ouverture…</PendingLabel>
              ) : (
                <>
                  <Crown aria-hidden className="size-5" />
                  Ouvrir le booster VIP
                </>
              )}
            </Button>
          ) : null}

          <NextBoosterCountdown
            nextFreeAt={game.boosters.nextFreeAt}
            onElapsed={game.refresh}
          />

          <LocalBoosterPanel
            clubs={game.clubs}
            ingots={game.ingots}
            disabled={isOpening}
            isPaying={opening === "regional"}
            // Le sachet régional sert aussi au booster départemental.
            onOpen={(area) =>
              open(() => game.openLocalBooster(area), "regional")
            }
          />

          <BoosterOffers game={game} disabled={isOpening} />
          <Link
            href="/boutique"
            className="text-chalk-muted hover:text-chalk min-h-11 content-center text-sm underline-offset-4 hover:underline"
          >
            Plus de lingots ? La boutique
          </Link>
          <Link
            href={ODDS_PATH}
            className="text-chalk-muted hover:text-chalk min-h-11 content-center text-xs underline-offset-4 hover:underline"
          >
            Probabilités du tirage
          </Link>
        </div>
      </div>
    </div>
  );
}
