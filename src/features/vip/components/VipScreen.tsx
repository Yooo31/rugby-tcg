"use client";

import Link from "next/link";
import { ODDS_PATH, TERMS_OF_SALE_PATH } from "@/lib/supabase/routes";
import { Crown } from "lucide-react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { PaperSection } from "@/components/ui/paper-section";
import {
  DAILY_MISSION_COUNT,
  MAX_FREE_BOOSTERS,
  VIP_MAX_FREE_BOOSTERS,
  VIP_MISSION_COUNT,
  VIP_OFFERS,
  type Promotion,
  type VipOffer,
} from "@/domain";
import { GameGate, type ReadyGame } from "@/features/game";
import { CheckoutButton } from "@/features/payments";
import { formatEuros } from "@/lib/money";
import { VIP_DATE_FORMAT } from "../lib/format";
import { VipBoosterCard } from "./VipBoosterCard";

export function VipScreen() {
  return <GameGate>{(game) => <Vip game={game} />}</GameGate>;
}

/** Avantages du pass, comparés au jeu gratuit. */
const ADVANTAGES = [
  {
    label: "Réserve de boosters gratuits",
    free: `${MAX_FREE_BOOSTERS}`,
    vip: `${VIP_MAX_FREE_BOOSTERS}`,
  },
  {
    label: "Booster VIP : aucune commune, une épique au moins",
    free: "—",
    vip: "1 toutes les 48 h",
  },
  {
    label: "Missions du jour",
    free: `${DAILY_MISSION_COUNT}`,
    vip: `${DAILY_MISSION_COUNT + VIP_MISSION_COUNT}, dont ${VIP_MISSION_COUNT} VIP`,
  },
  { label: "Badge VIP au classement", free: "—", vip: "Oui" },
] as const;

/** Économie de l'offre annuelle par rapport à douze mois. */
function yearlySaving(): number {
  const [month, year] = VIP_OFFERS;
  return Math.round((1 - year.priceCents / (month.priceCents * 12)) * 100);
}

function Vip({ game }: { readonly game: ReadyGame }) {
  const { vip } = game;
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <ScreenHeader title="Pass VIP" back="/boutique" />

      <section
        aria-labelledby="vip-statut"
        className="bg-night border-gold rounded-sheet flex items-center gap-4 border-2 p-4"
      >
        <Crown aria-hidden className="text-gold size-9 shrink-0" />
        <div className="min-w-0">
          <h2
            id="vip-statut"
            className="text-gold-light text-2xl font-bold normal-case"
          >
            {vip.isActive ? "Vous êtes VIP" : "Pas encore VIP"}
          </h2>
          <p className="mt-1 text-sm text-pretty">
            {vip.isActive && vip.until !== null
              ? `Jusqu'au ${VIP_DATE_FORMAT.format(vip.until)}.`
              : "Sans engagement : les avantages cessent à la fin de la période payée, vos cartes restent."}
          </p>
        </div>
      </section>

      <VipBoosterCard vip={vip} onReady={game.refresh} />

      <PaperSection title={vip.isActive ? "Prolonger" : "Devenir VIP"}>
        <ul className="grid grid-cols-2 gap-3">
          {VIP_OFFERS.map((offer) => (
            <li key={offer.id}>
              <VipOfferCard offer={offer} promotion={game.promotion} />
            </li>
          ))}
        </ul>
        <p className="text-ink-muted text-sm text-pretty">
          Paiement unique, sans renouvellement automatique. Voir les{" "}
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

      <PaperSection title="Avantages">
        <table className="w-full text-left text-sm">
          <thead className="text-ink-muted">
            <tr>
              <th scope="col">
                <span className="sr-only">Avantage</span>
              </th>
              <th scope="col" className="px-2 pb-1 font-medium">
                Gratuit
              </th>
              <th scope="col" className="text-ink pb-1 font-bold">
                VIP
              </th>
            </tr>
          </thead>
          <tbody>
            {ADVANTAGES.map((advantage) => (
              <tr key={advantage.label} className="border-paper-line border-t">
                <th scope="row" className="py-2 font-medium">
                  {advantage.label}
                </th>
                <td className="text-ink-muted p-2 tabular-nums">
                  {advantage.free}
                </td>
                <td className="py-2 font-bold tabular-nums">{advantage.vip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PaperSection>
    </div>
  );
}

function VipOfferCard({
  offer,
  promotion,
}: {
  readonly offer: VipOffer;
  readonly promotion: Promotion | null;
}) {
  const isYearly = offer.id === "vip-year";
  return (
    <article
      aria-label={`${offer.label} de pass VIP pour ${formatEuros(offer.priceCents)}`}
      className="bg-paper-tile shadow-key-paper flex h-full flex-col gap-2 rounded-2xl p-3 pb-4 text-center"
    >
      <p className="font-display text-2xl leading-none font-bold">
        {offer.label}
      </p>
      {isYearly ? (
        <p className="text-turf text-sm font-bold">
          {yearlySaving()} % d&apos;économie
        </p>
      ) : null}
      <div className="mt-auto">
        <CheckoutButton
          product={{ kind: "vip", id: offer.id }}
          promotion={promotion}
          variant={isYearly ? "primary" : "secondary"}
          className="px-2"
        />
      </div>
    </article>
  );
}
