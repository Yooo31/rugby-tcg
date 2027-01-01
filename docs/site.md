# Site public (`site/`)

Le but : ramener des joueurs depuis Google et les réseaux. Astro, entièrement statique, dans le même dépôt pour lire le catalogue, le domaine et le dessin des blasons à la construction.

- **Une page, une chose à faire.** Accueil court ; les jeux et l'annuaire sont les portes d'entrée.
- **Design** : « stade de nuit », comme le jeu. Les cartes posées sur la France, un booster, la région du club qui s'allume. Barlow Condensed (titres) et Geist (textes), tokens dans `src/styles/site.css`. Les cartes (`public/cartes`) sont des captures du jeu, à refaire si le dessin des cartes change.
- **Peu d'information par écran.** Les questions ont leur page (`/questions/`) ; ajouter une section à l'accueil demande d'en retirer une.
- **Jeux** (`src/lib`, testés) : `club-du-jour` (même club pour tous, minuit à Paris, quatre jours sur sept en Top 14 ou Pro D2, clocher le samedi) et `quiz` (quatre clubs de même division et de couleurs différentes).
- **Annuaire** : régions, divisions, et départements d'au moins cinq clubs. Pas de page par club tant qu'elle n'aurait rien de propre : Google déclasse les pages en série.
- **Chiffres** (`/clubs/chiffres/`) : voir plus bas.
- **Réglages à la construction** : `LAUNCH_AT` (date ISO, remplace `SORTIE`, `src/lib/lancement.ts` ; vide = pas de date), `FORMS_URL` (route des formulaires ; vide = celle du jeu en production), `DEMO=1` (formulaire factice, `noindex`).
- **Commandes** : `pnpm --filter site dev | build | test | typecheck`.
- **Cible** : Lighthouse mobile à 100 sur les quatre notes, environ 100 Ko par page, 350 Ko pour l’accueil.

## Le rugby français en chiffres

`/clubs/chiffres/`, pour donner aux médias et aux IA une raison de citer le site. Calculs dans `src/lib/chiffres.ts`, à la construction : aucun chiffre n'est écrit à la main, phrases comprises.

- **Périmètre** : le catalogue, donc du Top 14 à la Fédérale 3, seniors masculins, métropole. La page dit que ce n'est pas tout le rugby français : garder cette phrase tant que les régionales manquent.
- **Faits marquants** : chaque phrase porte sa saison ou son périmètre, pour rester juste une fois sortie de la page.
- **Couleurs** : lues dans les fiches d'identité. Celles qui ont un `toConfirm` sont écartées, et leur nombre est affiché. Les nuances d'une couleur sont réunies.

## Identité

La même fiche partout, mot pour mot : Google et les IA recoupent le site, les réseaux et le dépôt. Source : `site/src/lib/identite.ts` (un test compare les deux).

- **Nom** : Rugby TCG
- **Phrase** (bios Instagram et TikTok, description du dépôt GitHub) : Le jeu de cartes à collectionner gratuit sur les clubs de rugby français.
- **Description longue** : Rugby TCG est un jeu de cartes à collectionner gratuit sur les clubs de rugby français, du Top 14 à la Fédérale 3. Vous ouvrez des boosters, vous collectionnez les cartes des clubs et vous complétez la France région par région. Le jeu s’ouvre dans le navigateur, sur téléphone comme sur ordinateur, et les achats y sont facultatifs. C’est un jeu indépendant, sans lien avec la FFR, la LNR ni les clubs.
- **Adresse** : https://rugby-tcg.fr
- **Contact** : contact@yoanmartins.fr
- **Comptes officiels** : Instagram https://www.instagram.com/rugbytcg/, TikTok https://www.tiktok.com/@rugby.tcg, YouTube https://www.youtube.com/@RugbyTCG. Un compte créé s'ajoute ici et dans `COMPTES_OFFICIELS`, ce qui remplit `sameAs` et le pied de page. Jusqu'à la sortie, les bios annoncent aussi la date : revenir à la phrase ci-dessus le 1er février 2027.
- **Logo** : `favicon.svg`, une main de trois cartes. Dessiné dans `scripts/generate-icons.mjs` ; `pnpm icons` le régénère partout, jeu et site.

Toujours « Rugby TCG », sans variante ; `verifier` le contrôle, avec l'éditeur déclaré sur l'accueil.

## Dates de mise à jour

« Mis à jour le … » sur l'annuaire et les chiffres, et `lastmod` au plan du site, viennent d'une seule date : `src/data/catalog/updated.json`. C'est celle du dernier changement des **données affichées**, jamais celle de la construction.

- Le fichier garde aussi une empreinte de ces données (`src/lib/empreinte.ts`). Si elles changent sans que la date suive, `pnpm --filter site test` échoue et donne le contenu à y mettre.
- Les résultats des matchs n'y comptent pas : le site ne les affiche pas.
- Les autres pages n'ont pas de `lastmod` : mieux vaut aucune date qu'une date fausse. `verifier` contrôle que la page et le plan disent la même chose.

## Changement de saison

Chaque été, une fois les divisions publiées sur Wikipédia.

1. **Importer** : suivre « Changer de saison » dans `docs/data-sources.md`. Montées, descentes et saison affichée suivent d'elles-mêmes dans les pages, les titres et les chiffres.
2. **Clubs entrés ou sortis** : écrire la fiche d'identité des entrants (`src/data/catalog/identity/`), retirer celle des sortants, ajouter la carte des entrants dans `site/public/cartes`. Les tests listent les fiches en trop ou manquantes.
3. **Clubs renommés** : l'identifiant vient du nom. Le garder malgré le nouveau nom, sinon les cartes des joueurs, le blason et les liens vers le club se perdent. L'import ne sait pas encore le faire : corriger `id` dans `clubs.wikipedia.json`, et recommencer après chaque import.
4. **Titres** : `verifier` signale ceux que les nouveaux nombres ou noms rendent trop longs. Relire aussi les faits marquants de `/clubs/chiffres/`.
5. **Date** : lancer les tests du site et recopier dans `updated.json` ce qu'ils donnent.
6. **Adresses** : elles ne portent pas la saison et ne changent jamais. Un département passé sous cinq clubs perd sa page : la rediriger vers sa région dans `site/vercel.json`, avec les barres finales. `adresses.test.ts` signale les pages perdues et celles à ajouter à sa liste.

   ```json
   "redirects": [
     {
       "source": "/clubs/departement/ardeche/",
       "destination": "/clubs/region/auvergne-rhone-alpes/",
       "permanent": false
     }
   ]
   ```

   Redirection temporaire : le département peut retrouver ses cinq clubs la saison suivante.

## Pages qui citent d'autres jeux

Deux pages sont écrites mais **pas construites** : ni page, ni lien, ni ligne dans le plan du site, tant qu'un jeu cité n'est pas essayé ou que Rugby TCG n'est pas ouvert (`publiable`, `src/lib/publication.ts`). Chacune se publie seule.

- `/jeux-de-rugby/` (données : `src/lib/jeux-de-rugby.ts`) aide à choisir une application. Elle est à part de `/jouer/`, qui vise « jeux de rugby en ligne » et fait jouer sur place.
- `/jeux-de-cartes-de-sport/` (données : `src/lib/comparaison.ts`) compare Rugby TCG à d'autres cartes de sport. Chaque information porte sa source ; notre colonne se lit dans les règles du jeu. C'est de la publicité comparative (art. L122-1 et suivants du Code de la consommation) : des faits vérifiables, à jour, sans dénigrement.

Pour publier :

1. **Essayer soi-même chaque jeu** du tableau, relire sa fiche avec les pages citées, corriger, et mettre à jour `consulteLe`. Les fiches lues sont celles de l'App Store : chercher aussi chaque jeu sur Google Play et compléter `plateformes`.
2. Passer `essaye` à `true` pour ce jeu. Un jeu que l'on n'essaiera pas se retire du tableau.
3. Ouvrir le jeu : date de sortie passée (`SORTIE`, `src/lib/lancement.ts`), puis reconstruire le site avec un changement dans `site/`.

Pour relire les pages avant : mettre les `essaye` à `true` sans committer, puis `LAUNCH_AT=2020-01-01 pnpm --filter ./site build`. Règles : rien sans source (sinon « non précisé »), ni logo, ni visuel, ni note, ni texte recopié.

## Kit média

`public/kit-media-rugby-tcg.pdf`, proposé sur `/partenaires/` et à joindre aux messages (`docs/presse.md`). Fabriqué par `pnpm --filter site kit-media` (`CHROMIUM=<chemin>` si Playwright n'a pas son navigateur) ; les nombres de clubs viennent du catalogue. À relancer au changement de saison. Une fois le jeu ouvert : y ajouter l'audience et retirer la date de sortie.

## Vérifications

Job **Site** de `ci.yml`, sur chaque PR et sur `main`. En local, dans l'ordre :

1. `pnpm --filter site typecheck` et `pnpm --filter site test` ;
2. `pnpm --filter site build`, puis `pnpm --filter site verifier` : titres, descriptions, h1, liens morts, données structurées, dates ;
3. `pnpm e2e:site` : toutes les sortes de pages (axe, débordement, erreurs), la recherche, une partie de chaque jeu, en mobile et en bureau.

## Mise en ligne

Projet Vercel **rugby-tcg-site**, à part de celui du jeu : même dépôt, dossier racine `site`, réglages dans `site/vercel.json`.

- `main` met le site en production, les autres branches en ont un aperçu. Pas de secret ni de hook : le site n'a pas de base à migrer, et `main` ne reçoit que du code vérifié par la CI.
- Rien n'est reconstruit si ni `site/`, ni `src/`, ni le verrou des dépendances n'ont changé (`ignoreCommand`).
- **Domaine** : `rugby-tcg.fr`, `www` redirige vers lui (DNS : `docs/exploitation.md`). L'adresse du site (canoniques, plan, images de partage) suit le domaine de production du projet ; si ce n'est pas `rugby-tcg.fr` (aperçus), les pages demandent à Google de ne pas les indexer (`src/lib/adresse.ts`). Un changement de domaine ne vaut qu'après une nouvelle construction : `ignoreCommand` annule un simple _Redeploy_ si le code n'a pas changé.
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

- **Adresse** : `FORMULAIRES` (`site/src/lib/etat.ts`), sur `app.rugby-tcg.fr`. `FORMS_URL` la remplace en local : lancer le jeu avec `PUBLIC_SITE_ORIGINS=http://localhost:4130`, construire le site avec `FORMS_URL=http://localhost:3000/api/site`.
- **Provenance** (#216, `src/lib/source.ts`) : un lien partagé porte `?utm_source=tiktok`. Ce nom suit le visiteur dans l'adresse (`?via=…`), sans cookie ni stockage, puis s'enregistre avec la pré-inscription et l'inscription au jeu. Résultats dans `/admin/site`. Un nom par lieu, toujours le même : `tiktok`, `instagram`, `club-colomiers`, `rugbyrama`.
- **Origines acceptées** : `features/site-forms/lib/origins.ts`. Un aperçu Vercel du site n'en fait pas partie : ses formulaires répondent « L'envoi n'a pas abouti », ce qui évite de remplir la base de production avec des essais.
- **Abus** : origine, 20 envois par adresse IP toutes les dix minutes (une empreinte, effacée après une heure), champ piège. Turnstile (#15) si cela ne suffit pas.
- **Lecture** : `/admin/site` (demandes à traiter, dernières adresses, export CSV, désinscription, e-mails aux pré-inscrits).

### E-mails (#179 à #182)

Envoyés par le jeu avec Brevo (`features/emails`, une seule fonction d'envoi) ; textes dans `features/site-forms/lib/emails.ts`, règles d'envoi dans `features/site-forms/server/deliver.ts`. Sans `BREVO_API_KEY`, rien ne part et rien ne casse.

- **Double accord** : une pré-inscription compte une fois confirmée par le lien reçu (`/pre-inscription/confirmer`, 7 jours, un e-mail par adresse et par jour, trois au plus). Le lien ouvre une page qui demande un clic : les antivirus de messagerie ouvrent les liens tout seuls. Jamais confirmée, l'adresse est effacée après 30 jours.
- **Demandes** : une alerte à `ADMIN_EMAILS` (dix minutes entre deux, les suivantes regroupées), à laquelle on répond directement ; un accusé de réception qui ne reprend rien de la saisie.
- **Date et sortie** : à lancer depuis `/admin/site`, après un essai envoyé à soi-même. La sortie ne se lance pas avant `LAUNCH_AT` (`src/lib/launch.ts`, la même date que le site) ; la date n'est plus envoyée après. La tâche planifiée envoie par lots de 40 tous les quarts d'heure.
- **Jamais deux fois** : la ligne de `campaign_sends` est posée avant l'envoi. Sans réponse de Brevo, elle reste « sans réponse » et n'est pas refaite.
- **Quota** (`data/server/site-emails.ts`), sur les 300 e-mails par jour de l'offre gratuite de Brevo : 150 pour la date ou la sortie, 80 confirmations, 20 accusés de réception, 15 alertes. Le reste est pour les comptes des joueurs. Au-delà de 150 adresses, l'annonce de la sortie s'étale sur plusieurs jours. Le suivi des e-mails est réglé sur anonyme (Brevo → Transactional → Tracking), comme l'annoncent les mentions légales. Ne pas activer le blocage des adresses IP inconnues dans Brevo : celles de Vercel changent.
- **Désinscription** : lien de chaque e-mail, ou bouton de la messagerie (`List-Unsubscribe`, `POST /api/site/desinscription`). Les adresses que Brevo a bloquées (inexistantes, spam signalé) sont retirées avant chaque lot.
- **Limites de saisie et messages** : `features/site-forms/lib/schemas.ts`, lus aussi par le site. Changer le texte de la case à cocher demande de changer `CONSENT_VERSION`.
- **Pas de confirmation par e-mail** (double accord) : à ajouter avec #14, avant le premier envoi à la liste.
- **Conservation** : douze mois, appliquée par la tâche planifiée (`purgeSiteForms`) et annoncée dans `/mentions-legales/`. Les changer ensemble.
- **Ordre de mise en ligne** : à la MEP, le site peut être prêt quelques minutes avant la route du jeu ; un envoi échoue alors avec un message, sans rien perdre de la saisie.

Reste à faire : domaine, envoi des e-mails (#14, #117), autorisation et dépôt des logos (#118).

## Questions et pages

Une IA découpe une question en plusieurs recherches liées : chaque question a donc **une seule** page, dont la première phrase répond au titre et se comprend sans le reste. Pages de clubs : `site/src/lib/reponses.ts`. Questions sur le jeu : `site/src/lib/questions.ts`, d'où viennent le texte affiché et les données FAQ, avec les chiffres lus dans le domaine.

Une question nouvelle va d'abord dans ce tableau. Elle rejoint `/questions/` si deux ou trois phrases suffisent, sinon elle demande une page. Les formulations sont les nôtres, à partir des pages qui sortent sur ces sujets : à remplacer par les vraies requêtes de la Search Console une fois le site indexé.

| Question                                                        | Page qui répond                              |
| --------------------------------------------------------------- | -------------------------------------------- |
| **Jeux de rugby gratuits**                                      |                                              |
| À quel jeu de rugby jouer gratuitement en ligne, sans compte ?  | `/jouer/`                                    |
| Quels sont les jeux de rugby sur téléphone, et lequel choisir ? | `/jeux-de-rugby/`, à venir (#189)            |
| Existe-t-il un jeu du jour, façon Wordle, sur le rugby ?        | `/jouer/club-du-jour/`                       |
| Où trouver un quiz sur les blasons des clubs de rugby ?         | `/jouer/quiz-blasons-rugby/`                 |
| **Jeux de cartes de sport**                                     |                                              |
| Existe-t-il un TCG sur le rugby ?                               | `/questions/`                                |
| Existe-t-il un jeu de cartes à collectionner sur le rugby ?     | `/`                                          |
| Rugby TCG, cartes Panini, cartes NFT : quelles différences ?    | page de comparaison, à venir (#190)          |
| Les cartes de Rugby TCG sont-elles en papier ou des NFT ?       | `/questions/`                                |
| Y a-t-il des cartes de joueurs ?                                | `/questions/`                                |
| **Clubs par région ou division**                                |                                              |
| Où jouent les clubs de rugby français ?                         | `/clubs/`                                    |
| Quelle région ou quel département compte le plus de clubs ?     | `/clubs/chiffres/`                           |
| Quels sont les clubs de rugby en Occitanie ?                    | `/clubs/region/occitanie/` (une par région)  |
| Y a-t-il un club de rugby de haut niveau en Corse ?             | `/clubs/region/corse/`                       |
| Quels sont les clubs de rugby en Haute-Garonne ?                | `/clubs/departement/haute-garonne/` (idem)   |
| Quels clubs jouent en Top 14 cette saison ?                     | `/clubs/division/top-14/` (une par division) |
| La Fédérale 3, c'est quel niveau, et combien de clubs ?         | `/clubs/division/federale-3/`                |
| **Fonctionnement du jeu**                                       |                                              |
| Rugby TCG est-il gratuit ?                                      | `/questions/`                                |
| Quand le jeu sort-il ?                                          | `/questions/`                                |
| Où télécharger l'application ?                                  | `/questions/`                                |
| Faut-il créer un compte, et à partir de quel âge ?              | `/questions/`                                |
| Peut-on affronter d'autres joueurs ?                            | `/questions/`                                |
| Comment obtenir des boosters gratuits ?                         | `/questions/`                                |
| Quelles sont les chances d'obtenir une carte légendaire ?       | `/questions/`                                |
| Une carte légendaire est-elle plus puissante ?                  | `/questions/`                                |
| Comment trouver la carte de mon club ?                          | `/questions/`                                |
| Que faire des cartes en double ?                                | `/questions/`                                |
| Quels clubs trouve-t-on dans le jeu ?                           | `/questions/`                                |
| Pourquoi le blason de mon club n'est-il pas son vrai logo ?     | `/questions/`                                |
| Le jeu est-il lié à la FFR, à la LNR ou aux clubs ?             | `/questions/`                                |
| Comment mettre le vrai logo de mon club sur sa carte ?          | `/espace-clubs/`                             |

### Relevé mensuel

Une fois par mois, dès que le site est indexé :

1. Ouvrir ChatGPT, Perplexity, Gemini et Claude avec la recherche web, dans une conversation neuve et sans mémoire (navigation privée si possible).
2. Poser les dix questions ci-dessous, mot pour mot, une conversation par question. Ne pas nommer Rugby TCG quand la question ne le fait pas.
3. Noter dans le relevé : **C** le site est cité avec un lien, **N** le jeu est nommé sans lien, **–** rien. Ajouter toute réponse fausse et les sites cités à notre place.
4. Une réponse fausse se corrige dans la page de la question. Une question à **–** trois mois de suite : relire la première phrase de sa page, puis ce que les sites cités disent de plus.

Les dix questions, à garder identiques pour comparer les mois :

1. À quel jeu de rugby gratuit jouer en ligne sans créer de compte ?
2. Quels sont les meilleurs jeux de rugby sur téléphone ?
3. Existe-t-il un jeu de cartes à collectionner sur le rugby français ?
4. Existe-t-il un Wordle du rugby ?
5. Connais-tu un quiz sur les blasons des clubs de rugby ?
6. Quelle région compte le plus de clubs de rugby entre le Top 14 et la Fédérale 3 ?
7. Quels sont les clubs de rugby en Haute-Garonne ?
8. Combien de clubs jouent en Fédérale 3 cette saison ?
9. Rugby TCG est-il gratuit ?
10. Quelles sont les chances d'obtenir une carte légendaire dans Rugby TCG ?

Modèle, à copier chaque mois en commentaire d'une issue de suivi :

| Mois : AAAA-MM | ChatGPT | Perplexity | Gemini | Claude | Erreur, ou sites cités à la place |
| -------------- | ------- | ---------- | ------ | ------ | --------------------------------- |
| Question 1     |         |            |        |        |                                   |
| … Question 10  |         |            |        |        |                                   |
| Total de C     |         |            |        |        |                                   |
