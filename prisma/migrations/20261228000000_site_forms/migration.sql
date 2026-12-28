-- Formulaires du site public (#117, #118, #119) : pré-inscriptions, demandes
-- des partenaires et des clubs. Des visiteurs, pas des joueurs : aucun lien
-- avec `players`. Les longueurs sont celles de `features/site-forms`.
CREATE TABLE "waitlist" (
    "email" TEXT NOT NULL,
    "consent_version" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waitlist_pkey" PRIMARY KEY ("email"),
    CONSTRAINT "waitlist_email_check" CHECK ("email" = lower("email") AND char_length("email") <= 254)
);
CREATE INDEX "waitlist_created_at_idx" ON "waitlist"("created_at");

CREATE TABLE "site_requests" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "organisation" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT,
    "topic" TEXT,
    "email" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "handled_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "site_requests_kind_check" CHECK ("kind" IN ('partner', 'club')),
    CONSTRAINT "site_requests_topic_check" CHECK ("topic" IN ('logo', 'correction', 'other')),
    CONSTRAINT "site_requests_length_check" CHECK (
      char_length("organisation") <= 120 AND char_length("name") <= 120
      AND char_length("role") <= 120 AND char_length("email") <= 254
      AND char_length("message") <= 2000
    )
);
CREATE INDEX "site_requests_created_at_idx" ON "site_requests"("created_at");

-- Sécurité au niveau des lignes : activée, sans règle (voir CLAUDE.md).
ALTER TABLE "waitlist" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "waitlist" FROM anon, authenticated;
ALTER TABLE "site_requests" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "site_requests" FROM anon, authenticated;
