import { productPrice, type Promotion, type PurchaseProduct } from "@/domain";
import { formatEuros } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Prix d'un produit. Pendant une promotion, le prix normal est barré : c'est
 * le plus bas des 30 derniers jours, puisque deux promotions sont toujours
 * séparées de 30 jours (art. L112-1-1 du Code de la consommation).
 */
export function PriceTag({
  product,
  promotion,
  className,
}: {
  readonly product: PurchaseProduct;
  readonly promotion: Pick<Promotion, "percentOff"> | null;
  readonly className?: string;
}) {
  const { priceCents, regularCents } = productPrice(product, promotion);
  if (priceCents === regularCents)
    return <span className={className}>{formatEuros(priceCents)}</span>;
  return (
    <span
      className={cn(
        "inline-flex flex-row-reverse items-baseline justify-end gap-2",
        className,
      )}
    >
      {/* Lu « 4,79 € au lieu de 5,99 € », vu dans l'ordre inverse. */}
      <span>{formatEuros(priceCents)}</span>{" "}
      <s className="text-[0.7em] font-medium">
        <span className="sr-only">au lieu de</span> {formatEuros(regularCents)}
      </s>
    </span>
  );
}
