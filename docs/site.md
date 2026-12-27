# Site public (`site/`)

Le but : ramener des joueurs depuis Google et les réseaux. Astro, entièrement statique, dans le même dépôt pour lire le catalogue, le domaine et le dessin des blasons à la construction.

- **Une page, une chose à faire.** Accueil court ; les jeux et l'annuaire sont les portes d'entrée.
- **Design** : blanc et noir ; les couleurs viennent des clubs (bandeau de maillot, écharpe d'une bande par club). Police Archivo. Volontairement différent du « Stade de nuit » du jeu.
- **Jeux** (`src/lib`, testés) : `club-du-jour` (même club pour tous, minuit à Paris, quatre jours sur sept en Top 14 ou Pro D2, clocher le samedi) et `quiz` (quatre clubs de même division et de couleurs différentes).
- **Annuaire** : régions, divisions, et départements d'au moins cinq clubs. Pas de page par club tant qu'elle n'aurait rien de propre : Google déclasse les pages en série.
- **Réglages à la construction** : `LAUNCH_AT` (date ISO, vide = pas de date), `WAITLIST_URL` (reçoit les pré-inscriptions ; vide = pas de formulaire), `DEMO=1` (formulaire factice, `noindex`).
- **Commandes** : `pnpm --filter site dev | build | test | typecheck`.
- **Cible** : Lighthouse mobile à 100 sur les quatre notes, moins de 100 Ko par page.

Reste à faire : hébergement et domaine, API de pré-inscription (#117), CI du site, dépôt des logos (#118).
