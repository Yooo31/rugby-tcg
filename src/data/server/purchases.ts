import "server-only";
import { productPriceCents, type PurchaseProduct } from "@/domain";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { creditPayment } from "../player/purchases";
import {
  applyChange,
  isUniqueViolation,
  withLockedPlayer,
} from "./prisma-store";

/**
 * Issue du crédit d'un paiement : crédité, déjà crédité (Stripe renvoie un
 * même événement), ou refusé parce que le joueur possède déjà ce produit
 * unique (deux paiements ouverts en parallèle) : ce paiement-là est à
 * rembourser.
 */
export type CreditOutcome = "credited" | "replayed" | "refused";

/** Ce paiement a-t-il déjà été crédité, quel que soit le produit ? */
async function isCredited(
  tx: Prisma.TransactionClient,
  reference: string,
): Promise<boolean> {
  const where = { reference };
  return (
    (await tx.ingotPurchase.count({ where })) > 0 ||
    (await tx.vipMembership.count({ where })) > 0 ||
    (await tx.seasonPass.count({ where })) > 0
  );
}

/**
 * Crédite un produit payé, quel qu'il soit. À n'appeler que depuis le
 * serveur de paiement (webhook signé), avec le joueur rattaché au paiement
 * côté serveur : jamais un identifiant venu du navigateur.
 *
 * Sous le verrou du joueur, un paiement déjà crédité (même `reference`,
 * remboursé depuis ou non) ne crédite rien : deux livraisons simultanées du
 * même événement s'exécutent l'une après l'autre, et la seconde le voit.
 * La règle elle-même est `creditPayment` (`data/player/purchases.ts`).
 */
export async function creditPurchase(
  prisma: PrismaClient,
  playerId: string,
  product: PurchaseProduct,
  reference: string,
  now: Date,
  /** Prix payé ; par défaut le prix normal (hors promotion). */
  priceCents: number = productPriceCents(product),
): Promise<CreditOutcome> {
  try {
    return await withLockedPlayer(prisma, playerId, async (tx, before) => {
      if (await isCredited(tx, reference)) return "replayed";
      const change = creditPayment(
        before,
        product,
        { reference, priceCents },
        now.getTime(),
      );
      if (change.result === "refused") {
        console.error(
          `Produit unique déjà possédé, paiement à rembourser : ${reference}`,
        );
        return "refused";
      }
      return applyChange(tx, playerId, before, change);
    });
  } catch (error) {
    // Filet : l'index unique d'une voie payante active, si un don de l'admin
    // s'est glissé en même temps.
    if (isUniqueViolation(error)) return "refused";
    throw error;
  }
}

/** Ce qu'un remboursement a retiré, pour le journal. */
type RevokedPurchase = "ingots" | "vip" | "season-pass";

/**
 * Retire un achat remboursé ou contesté (`reference` = celle du crédit). Les
 * lingots sont repris sans passer sous zéro (ceux déjà dépensés restent
 * dépensés) ; une période VIP ou une voie payante cesse de compter. Un achat
 * déjà retiré ne retire rien : renvoie `null`.
 */
export async function revokePurchase(
  prisma: PrismaClient,
  reference: string,
): Promise<RevokedPurchase | null> {
  return prisma.$transaction(async (tx) => {
    const [ingots] = await tx.$queryRaw<
      { playerId: string; ingots: number }[]
    >`UPDATE ingot_purchases SET refunded_at = now()
      WHERE reference = ${reference} AND refunded_at IS NULL
      RETURNING player_id AS "playerId", ingots`;
    if (ingots) {
      await tx.$executeRaw`UPDATE players
        SET ingots = greatest(0, ingots - ${ingots.ingots}), updated_at = now()
        WHERE id = ${ingots.playerId}::uuid`;
      // L'offre de bienvenue a aussi des jours de VIP, au même paiement.
      await tx.$executeRaw`UPDATE vip_memberships SET refunded_at = now()
        WHERE reference = ${reference} AND refunded_at IS NULL`;
      return "ingots";
    }
    const vip =
      await tx.$executeRaw`UPDATE vip_memberships SET refunded_at = now()
      WHERE reference = ${reference} AND refunded_at IS NULL`;
    if (vip > 0) return "vip";
    const pass =
      await tx.$executeRaw`UPDATE season_passes SET refunded_at = now()
      WHERE reference = ${reference} AND refunded_at IS NULL`;
    return pass > 0 ? "season-pass" : null;
  });
}
