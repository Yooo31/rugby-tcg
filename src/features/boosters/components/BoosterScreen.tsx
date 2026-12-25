"use client";

import { Crown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ODDS_PATH } from "@/lib/supabase/routes";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { Button } from "@/components/ui/button";
import { GameGate, type OpenedBooster, type ReadyGame } from "@/features/game";
import { BoosterReveal } from "./BoosterReveal";
import { BoosterStage } from "./BoosterStage";
import { BoosterSummary } from "./BoosterSummary";
import { BoosterOffers } from "./BoosterOffers";
import { BoosterPips } from "./BoosterPips";
import { rarestLast } from "../lib/best-pull";
import type { PackVariant } from "../lib/pack-variant";
import { RegionalBoosterPanel } from "./RegionalBoosterPanel";
import { NextBoosterCountdown } from "./NextBoosterCountdown";

type Phase =
  | { readonly step: "idle" }
  | {
      readonly step: "opening";
      readonly variant: PackVariant;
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
  const [hasFailed, setHasFailed] = useState(false);
  const available = game.boosters.free + game.boosters.bonus;

  const open = async (
    openWith: () => Promise<OpenedBooster> = game.openBooster,
    variant: PackVariant = "general",
  ) => {
    setHasFailed(false);
    setPhase({ step: "opening", variant, opened: null });
    try {
      const booster = await openWith();
      const opened = { ...booster, cards: rarestLast(booster.cards) };
      setPhase({ step: "opening", variant, opened });
    } catch {
      setHasFailed(true);
      setPhase({ step: "idle" });
    }
  };

  if (phase.step === "reveal") {
    return (
      <BoosterReveal
        cards={phase.opened.cards}
        special={phase.opened.special}
        clubsById={game.clubsById}
        onDone={() => setPhase({ step: "summary", opened: phase.opened })}
      />
    );
  }

  if (phase.step === "summary") {
    return (
      <BoosterSummary
        cards={phase.opened.cards}
        special={phase.opened.special}
        clubsById={game.clubsById}
        remaining={available}
        onOpenAnother={() => open()}
        onBack={() => setPhase({ step: "idle" })}
      />
    );
  }

  const isOpening = phase.step === "opening";
  const openedNow = isOpening ? phase.opened : null;
  const isSpent = available === 0 && !isOpening;

  return (
    <div className="flex flex-col gap-5 sm:gap-8">
      <ScreenHeader eyebrow="Boosters" title="Coup d'envoi">
        <BoosterPips stock={game.boosters} className="mb-2" />
      </ScreenHeader>

      <div className="flex flex-col items-center gap-5 sm:gap-8 sm:pt-2">
        <BoosterStage
          variant={isOpening ? phase.variant : "general"}
          isSpent={isSpent}
          isOpening={isOpening}
          opened={openedNow}
          onOpen={() => open()}
          onDone={() => {
            if (openedNow) setPhase({ step: "reveal", opened: openedNow });
          }}
        />

        <div className="flex w-full max-w-xs flex-col items-center gap-3 text-center">
          {isSpent ? (
            <h2 className="text-2xl font-bold">Réserve vide</h2>
          ) : (
            <Button size="lg" block onClick={() => open()} disabled={isOpening}>
              {isOpening ? "Ouverture…" : "Ouvrir le booster"}
            </Button>
          )}

          {game.vip.booster.status === "ready" ? (
            <Button
              size="lg"
              block
              variant="secondary"
              onClick={() => open(game.openVipBooster, "vip")}
              disabled={isOpening}
              className="border-gold/60 text-gold"
            >
              <Crown aria-hidden className="size-5" />
              Ouvrir le booster VIP
            </Button>
          ) : null}

          <NextBoosterCountdown
            nextFreeAt={game.boosters.nextFreeAt}
            onElapsed={game.refresh}
          />
          {hasFailed ? (
            <p role="alert" className="text-danger text-sm">
              L&apos;ouverture a échoué. Réessayez.
            </p>
          ) : null}

          <RegionalBoosterPanel
            clubs={game.clubs}
            ingots={game.ingots}
            disabled={isOpening}
            onOpen={(region) =>
              open(() => game.openRegionalBooster(region), "regional")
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
