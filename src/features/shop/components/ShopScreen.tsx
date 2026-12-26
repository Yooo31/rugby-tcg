"use client";

import { Crown } from "lucide-react";
import Link from "next/link";
import { ODDS_PATH, TERMS_OF_SALE_PATH } from "@/lib/supabase/routes";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ButtonLink } from "@/components/ui/button";
import { PaperSection } from "@/components/ui/paper-section";
import { IngotAmount } from "@/components/ui/reward";
import {
  bestPack,
  INGOT_PACKS,
  packBonusPercent,
  productPrice,
  type IngotPack,
  type Promotion,
  VIP_BOOSTER_INTERVAL_HOURS,
  VIP_MAX_FREE_BOOSTERS,
  VIP_MISSION_COUNT,
} from "@/domain";
import { BoosterOffers } from "@/features/boosters";
import { GameGate, type ReadyGame } from "@/features/game";
import { CheckoutButton, WelcomeOfferCard } from "@/features/payments";
import { formatEuros } from "@/lib/money";
import { CosmeticShop } from "./CosmeticShop";

export function ShopScreen() {
  return <GameGate>{(game) => <Shop game={game} />}</GameGate>;
}

function Shop({ game }: { readonly game: ReadyGame }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <ScreenHeader title="Boutique" back="/" />

      {game.promotion ? <PromotionBanner promotion={game.promotion} /> : null}

      <WelcomeOfferCard isAvailable={game.welcomeOffer} />

      <VipBand isVip={game.vip.isActive} />

      <PaperSection title="Échanger des lingots">
        <BoosterOffers game={game} disabled={false} />
      </PaperSection>

      <PaperSection title="Lingots">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {INGOT_PACKS.map((pack) => (
            <li key={pack.id}>
              <IngotPackCard pack={pack} promotion={game.promotion} />
            </li>
          ))}
        </ul>
        <p className="text-ink-muted text-sm text-pretty">
          Ils s&apos;ajoutent à ceux que vous gagnez. Voir les{" "}
          <Link
            href={TERMS_OF_SALE_PATH}
            className="underline underline-offset-2"
          >
            conditions de vente
          </Link>{" "}
          et les{" "}
          <Link href={ODDS_PATH} className="underline underline-offset-2">
            probabilités
          </Link>
          .
        </p>
      </PaperSection>

      <CosmeticShop game={game} />
    </div>
  );
}

/** Le pass, vendu sur sa propre page : ici, ce qu'il apporte et un bouton. */
function VipBand({ isVip }: { readonly isVip: boolean }) {
  return (
    <section
      aria-labelledby="vip"
      className="bg-night border-gold rounded-sheet flex items-center gap-3 border-2 p-4"
    >
      <div className="min-w-0 flex-1">
        <h2
          id="vip"
          className="text-gold-light text-section flex items-center gap-2 font-bold normal-case"
        >
          <Crown aria-hidden className="text-gold size-6 shrink-0" />
          {isVip ? "Vous êtes VIP" : "Pass VIP"}
        </h2>
        <p className="mt-1 text-sm text-pretty">
          {VIP_MAX_FREE_BOOSTERS} boosters en réserve, un booster sans commune
          toutes les {VIP_BOOSTER_INTERVAL_HOURS} h, {VIP_MISSION_COUNT}{" "}
          missions VIP.
        </p>
      </div>
      <ButtonLink href="/vip" variant="secondary" className="px-4">
        {isVip ? "Mon pass" : "Découvrir"}
      </ButtonLink>
    </section>
  );
}

/** Paquet au meilleur bonus, mis en avant. */
const BEST_PACK_ID = bestPack().id;

function IngotPackCard({
  pack,
  promotion,
}: {
  readonly pack: IngotPack;
  readonly promotion: Promotion | null;
}) {
  const bonus = packBonusPercent(pack);
  const isBest = pack.id === BEST_PACK_ID;
  return (
    <article
      aria-label={`${pack.label} : ${pack.ingots} lingots pour ${formatEuros(productPrice({ kind: "ingots", id: pack.id }, promotion).priceCents)}`}
      className="bg-paper-tile shadow-key-paper relative flex h-full flex-col items-center gap-1 rounded-2xl p-3 pb-4"
    >
      {isBest ? (
        <p className="bg-gold text-night absolute -top-2 right-2 rounded-full px-2 text-xs leading-5 font-bold">
          Meilleure offre
        </p>
      ) : null}
      <p className="text-ink-muted text-sm">{pack.label}</p>
      <IngotAmount amount={pack.ingots} className="text-3xl leading-none" />
      {bonus > 0 ? (
        <p className="text-turf text-sm font-bold">+{bonus} % de lingots</p>
      ) : null}
      <div className="mt-auto w-full pt-1">
        <CheckoutButton
          product={{ kind: "ingots", id: pack.id }}
          promotion={promotion}
          className="px-2"
        />
      </div>
    </article>
  );
}

const PROMOTION_END = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Paris",
});

/** Promotion en cours : vraie baisse de prix, jusqu'à sa date de fin. */
function PromotionBanner({ promotion }: { readonly promotion: Promotion }) {
  // La fin est exclue : le dernier jour est la veille de `endsAt`.
  // « 1er novembre », comme on l'écrit en français.
  const lastDay = PROMOTION_END.format(promotion.endsAt - 1).replace(
    /^1 /,
    "1er ",
  );
  return (
    <PaperSection
      title={`${promotion.title} : −${promotion.percentOff} %`}
      aside="Promotion"
    >
      <p className="text-sm text-pretty">
        Sur tous les achats en euros, jusqu&apos;au {lastDay} inclus.
      </p>
    </PaperSection>
  );
}
