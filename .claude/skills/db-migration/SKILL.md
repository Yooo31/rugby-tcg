---
name: db-migration
description: Créer ou modifier une table, une colonne, une contrainte ou un index Postgres, écrire une migration Prisma, ajouter un champ à PlayerRecord. À utiliser pour tout changement de prisma/schema.prisma ou de prisma/migrations.
---

# Migration

Charger aussi le skill `supabase-postgres-best-practices` pour le SQL lui-même.

1. **Schéma** : modifier `prisma/schema.prisma` (colonnes en `snake_case` par `@map`, tables par `@@map`).
2. **Migration à la main** : `prisma/migrations/<AAAAMMJJhhmmss>_<sujet>/migration.sql`, un commentaire en tête qui dit pourquoi. `migrate dev` et `migrate diff` refusent la clé étrangère vers `auth.users` : écrire le SQL plutôt que de compter dessus. Les migrations déjà appliquées ne se modifient jamais.
3. **Toute nouvelle table** finit par :
   ```sql
   -- Sécurité au niveau des lignes : activée, sans règle (voir CLAUDE.md).
   ALTER TABLE "<table>" ENABLE ROW LEVEL SECURITY;
   REVOKE ALL ON "<table>" FROM anon, authenticated;
   ```
4. **Une valeur nouvelle dans une liste fermée** (`booster_openings.source`…) : retirer puis recréer la contrainte `CHECK`, comme `20261030000500_regional_boosters`.
5. **Champ du joueur** : `PlayerRecord` et `EMPTY_PLAYER_RECORD` (`src/data/player/repository.ts`), lecture et écriture dans `src/data/server/rows.ts` et `prisma-store.ts` (avec `rows.test.ts`), le stockage du mock (`src/data/mock/repositories.ts`), et l'export RGPD (`src/data/server/account.ts`) s'il s'agit d'une donnée du joueur.
6. **Vérifier** : `pnpm test:db` applique toutes les migrations sur une base vierge et vérifie qu'elles collent au client ; ajouter un `*.db.test.ts` pour toute requête nouvelle.
7. **Après déploiement** : `pnpm db:deploy`, puis contrôler les alertes de sécurité Supabase (`get_advisors`, type `security`).

Terminé quand : `pnpm test:db` est vert, toute nouvelle table a RLS et `REVOKE`, et `pnpm check` passe.
