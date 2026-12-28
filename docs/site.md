# Site public (`site/`)

Le but : ramener des joueurs depuis Google et les réseaux. Astro, entièrement statique, dans le même dépôt pour lire le catalogue, le domaine et le dessin des blasons à la construction.

- **Une page, une chose à faire.** Accueil court ; les jeux et l'annuaire sont les portes d'entrée.
- **Design** : « stade de nuit », comme le jeu. Les cartes posées sur la France, un booster, la région du club qui s'allume. Barlow Condensed (titres) et Geist (textes), tokens dans `src/styles/site.css`. Les cartes (`public/cartes`) sont des captures du jeu, à refaire si le dessin des cartes change.
- **Peu d'information par écran.** Les questions ont leur page (`/questions/`) ; ajouter une section à l'accueil demande d'en retirer une.
- **Jeux** (`src/lib`, testés) : `club-du-jour` (même club pour tous, minuit à Paris, quatre jours sur sept en Top 14 ou Pro D2, clocher le samedi) et `quiz` (quatre clubs de même division et de couleurs différentes).
- **Annuaire** : régions, divisions, et départements d'au moins cinq clubs. Pas de page par club tant qu'elle n'aurait rien de propre : Google déclasse les pages en série.
- **Réglages à la construction** : `LAUNCH_AT` (date ISO, vide = pas de date), `FORMS_URL` (route des formulaires ; vide = celle du jeu en production), `DEMO=1` (formulaire factice, `noindex`).
- **Commandes** : `pnpm --filter site dev | build | test | typecheck`.
- **Cible** : Lighthouse mobile à 100 sur les quatre notes, environ 100 Ko par page, 350 Ko pour l’accueil.

## Identité

La même fiche partout, mot pour mot : Google et les IA recoupent le site, les réseaux et le dépôt. Source : `site/src/lib/identite.ts` (un test compare les deux).

- **Nom** : Rugby TCG
- **Phrase** (bios Instagram et TikTok, description du dépôt GitHub) : Le jeu de cartes à collectionner gratuit sur les clubs de rugby français.
- **Description longue** : Rugby TCG est un jeu de cartes à collectionner gratuit sur les clubs de rugby français, du Top 14 à la Fédérale 3. Vous ouvrez des boosters, vous collectionnez les cartes des clubs et vous complétez la France région par région. Le jeu s’ouvre dans le navigateur, sur téléphone comme sur ordinateur, et les achats y sont facultatifs. C’est un jeu indépendant, sans lien avec la FFR, la LNR ni les clubs.
- **Adresse** : https://rugby-tcg.fr
- **Contact** : contact@yoanmartins.fr
- **Comptes officiels** : aucun pour l'instant. Un compte créé s'ajoute ici et dans `COMPTES_OFFICIELS`, ce qui remplit `sameAs`.
- **Logo** : l'emblème de l'en-tête (`favicon.svg`), en attendant #91.

Toujours « Rugby TCG », sans variante ; `verifier` le contrôle, avec l'éditeur déclaré sur l'accueil.

## Vérifications

Job **Site** de `ci.yml`, sur chaque PR et sur `main`. En local, dans l'ordre :

1. `pnpm --filter site typecheck` et `pnpm --filter site test` ;
2. `pnpm --filter site build`, puis `pnpm --filter site verifier` : titres, descriptions, h1, liens morts, données structurées ;
3. `pnpm e2e:site` : toutes les sortes de pages (axe, débordement, erreurs), la recherche, une partie de chaque jeu, en mobile et en bureau.

## Mise en ligne

Projet Vercel **rugby-tcg-site**, à part de celui du jeu : même dépôt, dossier racine `site`, réglages dans `site/vercel.json`.

- `main` met le site en production, les autres branches en ont un aperçu. Pas de secret ni de hook : le site n'a pas de base à migrer, et `main` ne reçoit que du code vérifié par la CI.
- Rien n'est reconstruit si ni `site/`, ni `src/`, ni le verrou des dépendances n'ont changé (`ignoreCommand`).
- **Domaine** : l'adresse du site (canoniques, plan, images de partage) suit le domaine de production du projet. Tant que ce n'est pas `rugby-tcg.fr`, les pages demandent à Google de ne pas les indexer (`src/lib/adresse.ts`). Après avoir branché le domaine : « Ouvrir le site aux moteurs », plus bas.
- **Revenir en arrière** : Vercel → rugby-tcg-site → Deployments → l'ancien → _Instant Rollback_.

### Ouvrir le site aux moteurs (#185)

`robots.txt` (`src/lib/robots.ts`) nomme et autorise les robots de recherche de ChatGPT, Bing et Google. `GPTBot`, qui sert à entraîner les modèles, est autorisé aussi ; l'écarter n'aurait pas d'effet sur la recherche. Pas de `llms.txt` : Google n'en a pas besoin.

Une fois `rugby-tcg.fr` branché, dans l'ordre :

1. Redéployer : le `noindex` tombe tout seul.
2. Vérifier l'accueil et une page de région, avec l'agent du robot : `curl -sA "OAI-SearchBot" -w "%{http_code}" https://rugby-tcg.fr/clubs/region/occitanie/ | grep -E "noindex|200$"` ne doit montrer que le code 200.
3. Vercel → rugby-tcg-site → Firewall : aucune règle ne bloque les robots. Cloudflare aussi, s'il fait plus que le DNS (#120).
4. Déclarer le site et `sitemap-index.xml` dans la Search Console, puis dans Bing Webmaster Tools (qui sait importer la première).

## Formulaires

Pré-inscription (accueil), partenaires et clubs. Le site n'a pas de serveur : il envoie au jeu, `POST /api/site/pre-inscription` ou `/api/site/demande`, qui valide et enregistre (feature `site-forms`, tables `waitlist` et `site_requests`).

- **Adresse** : `FORMULAIRES` (`site/src/lib/etat.ts`), à passer sur `app.rugby-tcg.fr` avec le domaine. `FORMS_URL` la remplace en local : lancer le jeu avec `PUBLIC_SITE_ORIGINS=http://localhost:4130`, construire le site avec `FORMS_URL=http://localhost:3000/api/site`.
- **Origines acceptées** : `features/site-forms/lib/origins.ts`. Un aperçu Vercel du site n'en fait pas partie : ses formulaires répondent « L'envoi n'a pas abouti », ce qui évite de remplir la base de production avec des essais.
- **Abus** : origine, 20 envois par adresse IP toutes les dix minutes (une empreinte, effacée après une heure), champ piège. Turnstile (#15) si cela ne suffit pas.
- **Lecture** : `/admin/site` (demandes à traiter, dernières adresses, export CSV, désinscription). Aucune alerte à l'arrivée d'une demande tant que l'envoi d'e-mails (#14) n'est pas branché.
- **Limites de saisie et messages** : `features/site-forms/lib/schemas.ts`, lus aussi par le site. Changer le texte de la case à cocher demande de changer `CONSENT_VERSION`.
- **Pas de confirmation par e-mail** (double accord) : à ajouter avec #14, avant le premier envoi à la liste.
- **Conservation** : douze mois, appliquée par la tâche planifiée (`purgeSiteForms`) et annoncée dans `/mentions-legales/`. Les changer ensemble.
- **Ordre de mise en ligne** : à la MEP, le site peut être prêt quelques minutes avant la route du jeu ; un envoi échoue alors avec un message, sans rien perdre de la saisie.

Reste à faire : domaine, envoi des e-mails (#14, #117), autorisation et dépôt des logos (#118).
