"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { PaperSheet } from "@/components/ui/paper-sheet";
import { PendingLabel } from "@/components/ui/pending-label";
import {
  productLabel,
  productPrice,
  type Promotion,
  type PurchaseProduct,
} from "@/domain";
import { formatEuros } from "@/lib/money";
import { TERMS_OF_SALE_PATH } from "@/lib/supabase/routes";
import { startCheckout, type CheckoutResult } from "../server/actions";
import { PriceTag } from "./PriceTag";

type CheckoutError = Extract<CheckoutResult, { ok: false }>["error"];

const ERROR_MESSAGES: Record<CheckoutError, string> = {
  unavailable: "Le paiement n'est pas disponible pour le moment.",
  invalid: "Cet achat n'est plus proposé. Rechargez la page.",
  "waiver-required": "Cochez la case pour continuer.",
  "already-owned": "Vous l'avez déjà.",
  "rate-limited": "Trop de tentatives : réessayez dans une minute.",
};

interface CheckoutButtonProps {
  readonly product: PurchaseProduct;
  /** Promotion en cours : le prix réduit est affiché, le prix normal barré. */
  readonly promotion?: Pick<Promotion, "percentOff"> | null;
  readonly className?: string;
  readonly variant?: "primary" | "secondary";
}

/**
 * Bouton d'achat en euros : demande la renonciation au délai de rétractation
 * (contenu fourni tout de suite), puis ouvre la page de paiement Stripe.
 */
export function CheckoutButton({
  product,
  promotion = null,
  className,
  variant = "secondary",
}: CheckoutButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [visit, setVisit] = useState(0);
  const open = () => {
    setVisit((count) => count + 1);
    setIsOpen(true);
  };
  return (
    <>
      <Button variant={variant} block onClick={open} className={className}>
        <span className="sr-only">Acheter {productLabel(product)} pour</span>{" "}
        <PriceTag product={product} promotion={promotion} />
      </Button>
      <CheckoutDialog
        // Une fenêtre neuve à chaque ouverture : la renonciation est un
        // consentement exprès, sa case ne reste jamais cochée.
        key={visit}
        product={product}
        promotion={promotion}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}

function CheckoutDialog({
  product,
  promotion,
  isOpen,
  onClose,
}: {
  readonly product: PurchaseProduct;
  readonly promotion: Pick<Promotion, "percentOff"> | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) {
  const checkboxId = useId();
  const [waives, setWaives] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = productLabel(product);
  const price = formatEuros(productPrice(product, promotion).priceCents);

  // Retour depuis Stripe par « Précédent » : la page restaurée doit pouvoir
  // relancer un paiement.
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => {
      if (event.persisted) setIsPending(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const pay = async () => {
    setIsPending(true);
    setError(null);
    try {
      const result = await startCheckout(product, waives);
      if (result.ok) {
        // Page de paiement chez Stripe : on quitte le jeu le temps de payer.
        window.location.assign(result.url);
        return;
      }
      setError(ERROR_MESSAGES[result.error]);
    } catch {
      setError(ERROR_MESSAGES.unavailable);
    }
    setIsPending(false);
  };

  return (
    <PaperSheet
      title={`Acheter : ${label}`}
      isOpen={isOpen}
      onClose={onClose}
      footer={
        <Button
          size="lg"
          block
          onClick={pay}
          disabled={!waives || isPending}
          aria-busy={isPending}
        >
          {isPending ? (
            <PendingLabel>Ouverture du paiement…</PendingLabel>
          ) : (
            `Payer ${price}`
          )}
        </Button>
      }
    >
      <div className="flex flex-col gap-4 text-left">
        <p className="font-display text-4xl font-bold tabular-nums">
          <PriceTag product={product} promotion={promotion} />
        </p>
        <label
          htmlFor={checkboxId}
          className="bg-paper-tile flex items-start gap-3 rounded-2xl p-3 text-sm text-pretty"
        >
          <input
            id={checkboxId}
            type="checkbox"
            checked={waives}
            onChange={(event) => setWaives(event.target.checked)}
            className="accent-turf mt-0.5 size-5 shrink-0 scheme-light"
          />
          <span>
            Je demande à recevoir mon achat tout de suite et je renonce à mon
            droit de rétractation de quatorze jours. J&apos;accepte les{" "}
            <Link
              href={TERMS_OF_SALE_PATH}
              target="_blank"
              className="font-semibold underline underline-offset-2"
            >
              conditions de vente
            </Link>
            .
          </span>
        </label>
        {error ? (
          <p role="alert" className="text-danger-ink text-sm font-semibold">
            {error}
          </p>
        ) : null}
        <p className="text-ink-muted text-xs text-pretty">
          Paiement sécurisé par Stripe. Vous allez être redirigé vers la page de
          paiement de Stripe. Nous ne voyons jamais vos coordonnées bancaires.
        </p>
      </div>
    </PaperSheet>
  );
}
