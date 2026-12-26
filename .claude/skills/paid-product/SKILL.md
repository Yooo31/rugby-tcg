---
name: paid-product
description: Ajouter, modifier ou retirer un produit payé en euros (paquet de lingots, pass VIP, voie payante de saison, offre unique), changer un prix, une promotion, le crédit ou le remboursement Stripe. À utiliser pour tout travail sur src/features/payments, domain/purchase.ts, domain/shop.ts ou data/server/purchases.ts.
---

# Produit payé

Lire d'abord `docs/mecaniques.md` (Boutique, Paiements) et `docs/economie.md` §4 (cadre légal). **Le webhook est la seule source de vérité d'un achat** : rien ne se crédite depuis le navigateur.

## Ajouter un produit

1. **Domaine** : le produit dans `PurchaseProduct` (`src/domain/purchase.ts`), son prix en centimes en constante nommée, et chaque aiguillage de `purchase.ts` (TypeScript les signale). Un produit unique par compte a sa règle d'éligibilité au domaine.
2. **Paiement** : `startCheckout` (`features/payments/server/actions.ts`) refuse un produit non éligible ; le prix vient de `productPrice`, promotion comprise, et part en métadonnée `priceCents`. `paidPurchase` (`features/payments/lib/checkout.ts`) le relit et le vérifie.
3. **Crédit** : un cas dans `creditPayment` (`src/data/player/purchases.ts`), transition pure de `PlayerRecord`, testée sans base dans `purchases.test.ts`. Un produit unique renvoie `refused` s'il est déjà possédé : le webhook rembourse alors ce paiement. `creditPurchase` (`src/data/server/purchases.ts`) n'y ajoute que le verrou du joueur et l'idempotence par `reference` (identifiant de session Stripe), et un nouvel événement s'écrit dans `saveEvents` (`prisma-store.ts`).
4. **Remboursement et litige** : `revokePurchase` doit retirer le produit (lingots sans passer sous zéro, période qui cesse de compter, `refunded_at`).
5. **Revenus** : le produit apparaît dans `/admin/revenus` (`data/server/revenue.ts`, `features/admin/lib/revenue.ts`).
6. **Légal** : CGV (`features/legal`), et case de renonciation au délai de rétractation sur le bouton (`CheckoutButton`).

## Règles

- Prix et promotions : une baisse réelle seulement, prix barré = le plus bas des 30 jours précédents (`canSchedulePromotion`). Une offre « jamais en promotion » l'exclut dans `productPrice`.
- Rien ne se renouvelle tout seul : achats ponctuels.
- Un nouvel événement Stripe écouté s'ajoute dans `handleEvent` (`webhook.ts`) **et** dans la configuration de l'endpoint Stripe (voir `docs/exploitation.md`).

Terminé quand : `webhook.test.ts` couvre crédit, rejeu, refus et retrait du produit ; `payments.db.test.ts` le crédite et le retire en base (`pnpm test:db`) ; puis `quality-gate`.
