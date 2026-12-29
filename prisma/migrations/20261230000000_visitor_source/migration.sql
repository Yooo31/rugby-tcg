-- Provenance d'un pré-inscrit et d'un joueur (#216) : le nom de la source, lu
-- dans le lien qui l'a amené (« tiktok »). Vide : inconnue. Même forme que
-- `cleanSource` (src/lib/source.ts). Les deux tables ont déjà leur RLS.
ALTER TABLE "waitlist" ADD COLUMN "source" TEXT,
  ADD CONSTRAINT "waitlist_source_check" CHECK ("source" ~ '^[a-z0-9_.-]{1,40}$');
ALTER TABLE "players" ADD COLUMN "source" TEXT,
  ADD CONSTRAINT "players_source_check" CHECK ("source" ~ '^[a-z0-9_.-]{1,40}$');
