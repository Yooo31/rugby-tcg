-- Missions proposées sur téléphone (#212) : ajouter le jeu à l'écran d'accueil,
-- puis activer les notifications. Une mission proposée prend la place d'une
-- mission du jour jusqu'à sa réussite : un état de plus, `proposed`. La liste
-- est seulement élargie, l'ancien code n'est pas gêné le temps du déploiement.
ALTER TABLE "welcome_missions" DROP CONSTRAINT "welcome_missions_status_check";
ALTER TABLE "welcome_missions" ADD CONSTRAINT "welcome_missions_status_check"
  CHECK ("status" IN ('waived', 'proposed', 'completed', 'claimed'));
