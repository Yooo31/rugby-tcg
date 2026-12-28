-- Missions de bienvenue (#127) : ouvrir son premier booster, puis activer les
-- notifications. Une seule fois par compte, sans date : une ligne par mission
-- notée (abandonnée, réussie ou récupérée), aucune ligne pour une mission à
-- faire. Une table à part et non des colonnes de `players` : l'ancien code,
-- qui tourne encore le temps du déploiement, n'y touche pas.
CREATE TABLE "welcome_missions" (
    "player_id" UUID NOT NULL,
    "mission_id" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "welcome_missions_pkey" PRIMARY KEY ("player_id", "mission_id"),
    CONSTRAINT "welcome_missions_status_check"
      CHECK ("status" IN ('waived', 'completed', 'claimed'))
);

ALTER TABLE "welcome_missions" ADD CONSTRAINT "welcome_missions_player_id_fkey"
  FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Joueurs déjà inscrits : la mission « premier booster » ne s'applique pas à
-- ceux qui en ont déjà ouvert un (un compte créé sans jamais jouer est un
-- nouveau joueur, que la mission guide encore). Les notifications restent
-- proposées à tous ceux qui ne les ont pas encore activées.
INSERT INTO "welcome_missions" ("player_id", "mission_id", "status")
SELECT p."id", 'first-booster', 'waived'
FROM "players" p
WHERE EXISTS (SELECT 1 FROM "owned_cards" c WHERE c."player_id" = p."id")
   OR EXISTS (SELECT 1 FROM "booster_openings" o WHERE o."player_id" = p."id");

INSERT INTO "welcome_missions" ("player_id", "mission_id", "status")
SELECT DISTINCT s."player_id", 'notifications', 'waived'
FROM "push_subscriptions" s;

-- Sécurité au niveau des lignes : activée, sans règle (voir CLAUDE.md).
ALTER TABLE "welcome_missions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "welcome_missions" FROM anon, authenticated;
