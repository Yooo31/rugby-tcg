import {
  creditIngotPack,
  extendVip,
  getIngotPack,
  getVipOffer,
  WELCOME_OFFER,
  type PurchaseProduct,
} from "@/domain";
import type { PlayerRecord, RecordChange } from "./repository";

/**
 * Crédit d'un produit payé en euros : une transition pure de l'état du
 * joueur, la même pour chaque sorte de produit. Le stockage n'y ajoute que
 * l'idempotence (un paiement, un crédit) et le verrou du joueur.
 */

/** Le paiement tel que le prestataire l'a confirmé. */
interface Payment {
  /** Identifiant du paiement chez le prestataire : un paiement, un crédit. */
  readonly reference: string;
  /** Prix réellement payé, promotion comprise, en centimes. */
  readonly priceCents: number;
}

/**
 * `refused` : le joueur possède déjà ce produit unique (deux paiements
 * ouverts en parallèle). Rien ne change, et ce paiement est à rembourser.
 */
type Credit = "credited" | "refused";

const refused = (record: PlayerRecord): RecordChange<Credit> => ({
  record,
  result: "refused",
});

/** Crédite `product`, payé par `payment`, à l'instant `at` (ms Unix). */
export function creditPayment(
  record: PlayerRecord,
  product: PurchaseProduct,
  payment: Payment,
  at: number,
): RecordChange<Credit> {
  switch (product.kind) {
    case "ingots": {
      const pack = getIngotPack(product.id);
      return {
        record: { ...record, wallet: creditIngotPack(record.wallet, pack.id) },
        result: "credited",
        events: [
          {
            type: "ingots-purchased",
            packId: pack.id,
            ingots: pack.ingots,
            ...payment,
          },
        ],
      };
    }
    case "vip": {
      const offer = getVipOffer(product.id);
      const membership = extendVip(record.vipMemberships, at, offer.days);
      return {
        record: {
          ...record,
          vipMemberships: [...record.vipMemberships, membership],
        },
        result: "credited",
        events: [
          {
            type: "vip-granted",
            membership,
            purchase: { offerId: offer.id, ...payment },
          },
        ],
      };
    }
    case "season-pass": {
      if (record.seasonPasses.includes(product.id)) return refused(record);
      return {
        record: {
          ...record,
          seasonPasses: [...record.seasonPasses, product.id],
        },
        result: "credited",
        events: [
          { type: "season-pass-purchased", seasonId: product.id, ...payment },
        ],
      };
    }
    case "welcome": {
      if (record.welcomeOfferTaken) return refused(record);
      const membership = extendVip(
        record.vipMemberships,
        at,
        WELCOME_OFFER.vipDays,
      );
      return {
        record: {
          ...record,
          wallet: {
            ...record.wallet,
            ingots: record.wallet.ingots + WELCOME_OFFER.ingots,
          },
          vipMemberships: [...record.vipMemberships, membership],
          welcomeOfferTaken: true,
        },
        result: "credited",
        events: [
          {
            type: "ingots-purchased",
            packId: WELCOME_OFFER.id,
            ingots: WELCOME_OFFER.ingots,
            ...payment,
          },
          // Les jours de VIP sont compris dans le prix : ils ne comptent pas
          // une seconde fois dans le revenu.
          {
            type: "vip-granted",
            membership,
            purchase: {
              offerId: WELCOME_OFFER.id,
              priceCents: 0,
              reference: payment.reference,
            },
          },
        ],
      };
    }
  }
}
