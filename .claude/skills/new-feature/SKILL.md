---
name: new-feature
description: Créer une nouvelle feature ou un nouvel écran de Rugby TCG en respectant l'architecture du projet. À utiliser dès qu'on ajoute un dossier sous src/features ou une route sous src/app (missions, classements, administration, profil…).
---

# Créer une feature

1. **Règles du jeu d'abord.** Toute règle nouvelle (calcul, validation, tri métier) va dans `src/domain/<sujet>.ts`, pure, avec son test, et s'exporte par `src/domain/index.ts`. Aléa et date sont des paramètres.
2. **Données ensuite.** Si la feature lit ou change l'état du joueur : suivre le skill `player-action`. Un produit payé : le skill `paid-product`. Une table ou une colonne : le skill `db-migration`. Une page réservée à l'admin : appeler `requireAdmin()` dans la page **et** dans chaque action.
3. **État partagé.** Si plusieurs écrans en ont besoin, l'exposer par `GameProvider` (`src/features/game`). Sinon, état local à l'écran.
4. **La feature.**
   ```
   src/features/<feature>/
     components/<Feature>Screen.tsx   "use client", enveloppé dans <GameGate>
     components/…                     sous-composants
     lib/…                            fonctions pures propres à la feature (+ tests)
     index.ts                         exports publics uniquement
   ```
5. **La route.** `src/app/(game)/<route>/page.tsx` : exporte `metadata` et rend l'écran, rien d'autre. Un paramètre d'URL, comme la session, se lit sous `<Suspense>` **dans la page elle-même** (voir `classeur/[albumId]/page.tsx`) : celui d'un layout ne couvre pas la navigation.
6. **La navigation.** Trois onglets, pas un de plus : rattacher la route à un onglet (`sections` dans `TABS`, `src/components/layout/AppShell.tsx`) et choisir son cadre (`layoutOf` : scène plein écran ou page qui défile).
7. **Vérifier.** Le skill `quality-gate`.

## À ne pas faire

- Importer `@/features/<autre>/components/...` : passer par `@/features/<autre>`.
- Importer `@/data/mock/...` depuis une feature : passer par `@/data`.
- Mettre de la logique dans `src/app`.
- Écrire une couleur ou une durée en dur : utiliser les tokens de `globals.css`.
