---
name: player-action
description: Ajouter ou modifier une action qui lit ou change l'état du joueur (ouvrir un booster, acheter en lingots, récupérer une récompense, équiper, choisir). À utiliser dès qu'une méthode s'ajoute à PlayerRepository ou qu'un refus nouveau apparaît.
---

# Action du joueur

Une action passe par un seul chemin, arbitré par le serveur. Chaque étape ci-dessous se termine quand son test est vert.

1. **Règle pure** dans `src/domain/<sujet>.ts`, avec son test : la transition de l'état (portefeuille, réserve, journal…) et son refus, une erreur nommée du domaine (`class XxxError extends Error`, constructeur sans paramètre). Montants en constantes nommées et commentées.
2. **Contrat** : la méthode dans `PlayerRepository` (`src/data/repositories.ts`), avec son JSDoc qui nomme chaque refus. Elle renvoie un `PlayerSnapshot`, ou une `BoosterOpening` si elle tire des cartes.
3. **Règles du joueur** dans `createPlayerRepository` (`src/data/player/repository.ts`), par `update(...)` : la transition tourne sous le verrou de la ligne du joueur. Un fait à consigner (ouverture, flux de lingots) part en `PlayerEvent`. Une ouverture passe par `openWith`, qui fait avancer missions, saison et carte spéciale.
4. **Mock** : brancher la méthode dans `src/data/mock/repositories.ts`, tester dans `repositories.test.ts`.
5. **Commande** : une ligne dans `PARAMETERS` (`src/features/game/lib/player-command.ts`), avec le schéma Zod de chaque paramètre (`lib/inputs.ts` ou le domaine). TypeScript refuse tant qu'elle manque. Rien à toucher dans `actions.ts` ni dans `server-repositories.ts` : la commande y passe d'elle-même, parrainage compris après une ouverture.
6. **Refus nouveau** : une entrée dans `REFUSALS` (`src/features/game/lib/action-result.ts`) : code, erreur et message au vouvoiement. Sans elle, le refus arrive au joueur comme une panne.
7. **Écran** : l'action dans `GameActions` (`src/features/game/GameProvider.tsx`), par `publish(...)` ou `reveal(...)`. L'écran affiche le `PlayerSnapshot` reçu, sans recalculer un solde.
8. **Stockage** : si `PlayerRecord` gagne un champ, suivre le skill `db-migration`.
9. **Publication** : une probabilité ou un prix nouveau se lit dans `/probabilites` (`OddsPage.tsx`) et `docs/mecaniques.md`, depuis la constante du domaine.

Terminé quand : chaque refus a son test au domaine et son entrée dans `REFUSALS`, le mock et (si la base change) `pnpm test:db` sont verts, puis `quality-gate`.
