---
name: quality-gate
description: Vérifier qu'un changement de Rugby TCG est prêt à être livré. À utiliser avant d'annoncer qu'une tâche est terminée, avant un commit ou une pull request.
---

# Contrôle avant livraison

1. `pnpm check` : types, lint, tests avec couverture (seuil bloquant sur `domain`, `data`, `lib`, `features/*/lib` et les actions serveur du jeu et des paiements), fallow (code mort, duplication, santé), build. Tout doit passer ; ne jamais désactiver une règle ni baisser un seuil pour y arriver.
2. `pnpm test:db` si `prisma/`, `src/data/server` ou une requête SQL a changé (Docker requis) : il porte aussi le seuil de couverture de `src/data/server`.
3. `pnpm e2e` si un parcours, une page ou l'authentification a changé (pile Supabase locale : voir `docs/exploitation.md`).
4. Pour tout changement visible, lancer `pnpm dev` et parcourir dans un navigateur, en 390 px puis en grand écran :
   - ouvrir un booster → révélation → résumé → classeur → un album ;
   - recharger : les cartes sont toujours là ;
   - pas de défilement horizontal, pas d'erreur dans la console ;
   - « réduire les animations » activé : rien ne bouge, tout reste utilisable.
5. Relire le diff avec les règles non négociables de `CLAUDE.md` en tête, puis mettre à jour `CLAUDE.md`, `docs/mecaniques.md` ou `GLOSSARY.md` si une règle, une mécanique ou un terme a changé.
6. Rendre compte honnêtement : ce qui a été vérifié, ce qui ne l'a pas été, ce qui échoue.
