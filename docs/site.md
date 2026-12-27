# Site public (`site/`)

Le but : ramener des joueurs depuis Google et les réseaux. Astro, entièrement statique, dans le même dépôt pour lire le catalogue, le domaine et le dessin des blasons à la construction.

- **Une page, une chose à faire.** Accueil court ; les jeux et l'annuaire sont les portes d'entrée.
- **Design** : « stade de nuit », comme le jeu. Les cartes posées sur la France, un booster, la région du club qui s'allume. Barlow Condensed (titres) et Geist (textes), tokens dans `src/styles/site.css`. Les cartes (`public/cartes`) sont des captures du jeu, à refaire si le dessin des cartes change.
- **Peu d'information par écran.** Les questions ont leur page (`/questions/`) ; ajouter une section à l'accueil demande d'en retirer une.
- **Jeux** (`src/lib`, testés) : `club-du-jour` (même club pour tous, minuit à Paris, quatre jours sur sept en Top 14 ou Pro D2, clocher le samedi) et `quiz` (quatre clubs de même division et de couleurs différentes).
- **Annuaire** : régions, divisions, et départements d'au moins cinq clubs. Pas de page par club tant qu'elle n'aurait rien de propre : Google déclasse les pages en série.
- **Réglages à la construction** : `LAUNCH_AT` (date ISO, vide = pas de date), `WAITLIST_URL` (reçoit les pré-inscriptions ; vide = pas de formulaire), `DEMO=1` (formulaire factice, `noindex`).
- **Commandes** : `pnpm --filter site dev | build | test | typecheck`.
- **Cible** : Lighthouse mobile à 100 sur les quatre notes, environ 100 Ko par page, 350 Ko pour l’accueil.

Reste à faire : hébergement et domaine, API de pré-inscription (#117), CI du site, dépôt des logos (#118).
