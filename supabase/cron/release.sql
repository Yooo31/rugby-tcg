-- Mise en production du mardi, déclenchée par Supabase (pg_cron + pg_net).
-- GitHub Actions a lancé la première avec neuf heures de retard : ici, Postgres
-- demande à GitHub de lancer le workflow « Release candidate » à l'heure dite.
--
-- Le jeton n'est jamais écrit ici : il est lu dans le coffre de Supabase (Vault)
-- sous le nom `github_release_dispatch`, à créer une fois dans l'éditeur SQL :
--   select vault.create_secret('<jeton>', 'github_release_dispatch');
-- Jeton personnel à grain fin, limité à ce dépôt, avec le seul droit
-- « Actions : Read and write ». Ce n'est pas RELEASE_TOKEN, qui peut écrire le
-- code : celui-ci ne doit pas quitter GitHub. Il expire : le renouveler avec
-- vault.update_secret (docs/exploitation.md, Mise en production).
--
-- Rejouable : la tâche est remplacée si elle existe déjà.
-- À lancer après supabase/cron/notifications.sql, qui installe les extensions.

SELECT cron.unschedule('release')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'release');

SELECT cron.schedule(
  'release',
  -- pg_cron compte en UTC : 5 h à Paris, c'est 4 h l'hiver et 3 h l'été. La tâche
  -- se réveille aux deux heures, et la condition finale ne garde que la bonne.
  '0 3,4 * * 2',
  $$
  SELECT net.http_post(
    url := 'https://api.github.com/repos/Yooo31/rugby-tcg/actions/workflows/release-candidate.yml/dispatches',
    -- Sans `inputs` : la PR se fusionne seule quand la CI passe (défaut du workflow).
    body := '{"ref": "main"}'::jsonb,
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (
        SELECT decrypted_secret FROM vault.decrypted_secrets
        WHERE name = 'github_release_dispatch'
      ),
      'Accept', 'application/vnd.github+json',
      'Content-Type', 'application/json',
      -- GitHub refuse une requête sans agent.
      'User-Agent', 'rugby-tcg-pg-cron'
    ),
    timeout_milliseconds := 30000
  )
  WHERE extract(hour FROM now() AT TIME ZONE 'Europe/Paris') = 5;
  $$
);
