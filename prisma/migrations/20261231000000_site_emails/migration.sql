-- E-mails du site public (#179 à #182).

-- Double accord : une adresse ne compte qu'une fois confirmée depuis sa boîte.
-- Le jeton sert aux liens « confirmer » et « se désinscrire ».
ALTER TABLE "waitlist"
  ADD COLUMN "token" UUID NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN "confirmation_sent_at" TIMESTAMPTZ,
  ADD COLUMN "confirmation_count" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "confirmed_at" TIMESTAMPTZ;
CREATE UNIQUE INDEX "waitlist_token_key" ON "waitlist"("token");

-- Demande signalée à l'administrateur ; celles d'avant ont déjà été lues.
ALTER TABLE "site_requests" ADD COLUMN "alerted_at" TIMESTAMPTZ;
UPDATE "site_requests" SET "alerted_at" = "created_at";

-- Les deux e-mails promis aux pré-inscrits : la date, puis la sortie.
CREATE TABLE "campaigns" (
    "kind" TEXT NOT NULL,
    "launched_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("kind"),
    CONSTRAINT "campaigns_kind_check" CHECK ("kind" IN ('date', 'release'))
);

-- Une ligne par personne, posée AVANT l'envoi : jamais deux fois le même e-mail.
CREATE TABLE "campaign_sends" (
    "kind" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'sending',
    "sent_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "campaign_sends_pkey" PRIMARY KEY ("kind", "email"),
    CONSTRAINT "campaign_sends_status_check" CHECK ("status" IN ('sending', 'sent', 'refused')),
    CONSTRAINT "campaign_sends_kind_fkey" FOREIGN KEY ("kind") REFERENCES "campaigns"("kind") ON DELETE CASCADE ON UPDATE CASCADE,
    -- Une personne désinscrite disparaît aussi d'ici.
    CONSTRAINT "campaign_sends_email_fkey" FOREIGN KEY ("email") REFERENCES "waitlist"("email") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "campaign_sends_sent_at_idx" ON "campaign_sends"("sent_at");

-- Sécurité au niveau des lignes : activée, sans règle (voir CLAUDE.md).
ALTER TABLE "campaigns" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "campaigns" FROM anon, authenticated;
ALTER TABLE "campaign_sends" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "campaign_sends" FROM anon, authenticated;
