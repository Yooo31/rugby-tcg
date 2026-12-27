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

## Vérifications

Job **Site** de `ci.yml`, sur chaque PR et sur `main`. En local, dans l'ordre :

1. `pnpm --filter site typecheck` et `pnpm --filter site test` ;
2. `pnpm --filter site build`, puis `pnpm --filter site verifier` : titres, descriptions, h1, liens morts, données structurées ;
3. `pnpm e2e:site` : toutes les sortes de pages (axe, débordement, erreurs), la recherche, une partie de chaque jeu, en mobile et en bureau.

## Mise en ligne

Projet Vercel **rugby-tcg-site**, à part de celui du jeu : même dépôt, dossier racine `site`, réglages dans `site/vercel.json`.

- `main` met le site en production, les autres branches en ont un aperçu. Pas de secret ni de hook : le site n'a pas de base à migrer, et `main` ne reçoit que du code vérifié par la CI.
- Rien n'est reconstruit si ni `site/`, ni `src/`, ni le verrou des dépendances n'ont changé (`ignoreCommand`).
- **Domaine** : l'adresse du site (canoniques, plan, images de partage) suit le domaine de production du projet. Tant que ce n'est pas `rugby-tcg.fr`, les pages demandent à Google de ne pas les indexer (`src/lib/adresse.ts`). Après avoir branché le domaine : redéployer, puis déclarer le site et `sitemap-index.xml` dans la Search Console.
- **Revenir en arrière** : Vercel → rugby-tcg-site → Deployments → l'ancien → _Instant Rollback_.

La page `/mentions-legales/` dit que le site ne demande aucune donnée : **à réécrire avant d'ouvrir la pré-inscription** (`WAITLIST_URL`). L'éditeur vient de `src/features/legal/lib/editor.ts`.

Reste à faire : domaine, API de pré-inscription (#117), dépôt des logos (#118).
