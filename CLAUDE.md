# CLAUDE.md — Rugby TCG

> Source de vérité du projet. Les règles de Next.js propres à cette version sont dans `AGENTS.md` (géré par `next dev`).

@AGENTS.md

## Le produit en une phrase

Jeu de cartes à collectionner (PWA mobile d'abord) sur les clubs de rugby français, du Top 14 à la Fédérale 3 : on ouvre des boosters, on collectionne des clubs, on complète des albums, et les missions du jour rapportent des lingots à échanger contre d'autres boosters.

## Où lire quoi

- **Vocabulaire du jeu** (carte, rareté, puissance, booster, lingot, album…) : `GLOSSARY.md`. Nommer chaque concept par son terme.
- **Produit**, ce que le jeu doit faire et la feuille de route : `docs/spec.md`.
- **Mécanique** à modifier (boosters, missions, VIP, boutique, promotions, paiements, saison, cosmétiques, parrainage, série, classement, admin) : `docs/mecaniques.md`, puis `docs/economie.md` pour le pourquoi des montants et le cadre légal.
- **Production**, hébergement, RGPD, notifications, Sentry, montée de Next.js, CI et versions : `docs/exploitation.md`.
- **Site public** (`site/`, Astro) : `docs/site.md`.
- **Présenter le jeu** (dossier de presse, messages de lancement) : `docs/presse.md`.
- **Interface** : `docs/design-system.md`. **Sources des clubs** : `docs/data-sources.md`.
- **Décisions d'architecture** déjà tranchées : `docs/adr/`.

## Règles non négociables

- **Rareté ≠ puissance.** La rareté est tirée au sort et fixée sur la carte ; la puissance vient du club (division, plus la forme quand elle sera affichée) et évolue. Aucun code ne doit déduire l'une de l'autre.
- **Le domaine est pur.** `src/domain` ne dépend ni de React, ni de Next, ni des données. Tout aléa (`Rng`) et toute date y sont injectés. ESLint le vérifie.
- **L'UI ne connaît que les interfaces de dépôt** (`src/data/repositories.ts`). Jamais d'import de `@/data/mock/*` hors de `src/data`. ESLint le vérifie.
- **Une feature n'importe une autre que par son `index.ts`.** ESLint le vérifie.
- **TypeScript strict, zéro `any`**, pas de `@ts-ignore` sans commentaire qui le justifie.
- **Toute couleur, typo, rayon ou durée vient d'un token** de `src/app/globals.css`. Seule exception : les dégradés décoratifs des CSS Modules de carte, et les matières de la scène 3D du sachet (`features/boosters/lib`), que WebGL ne lit pas dans le CSS.
- **Pas de logo officiel de club** tant que les droits ne sont pas acquis : on utilise `ClubCrest` (blason généré, dessin décrit dans `features/cards/lib/crest.ts` : forme, motif, symbole, sigle, étoiles selon la division). Le symbole et le motif d'un club se choisissent dans sa fiche d'identité (`data/catalog/identity/`, symboles faits pour le Top 14 et la Pro D2) : un symbole générique qui évoque un lieu ou une tradition (volcan, ancre, croix occitane…), jamais une imitation du logo. Les logos sont des marques et des œuvres protégées : ni Wikipédia ni une demande de joueur ne lèvent cette règle.
- **Toute logique livrée a ses tests**, co-localisés (`foo.ts` → `foo.test.ts`). Seuil de couverture bloquant (90 % des lignes) sur `domain`, `data`, `lib`, les `features/*/lib` et les actions serveur du jeu et des paiements (`vitest.config.mts`) ; `data/server` a le sien dans `pnpm test:db` (`vitest.db.config.mts`), seul à toucher Postgres. Une exclusion se justifie par un commentaire dans la config. Le tirage a des tests de fréquences (graine fixe, χ² au risque de 0,1 %, `src/test/statistics.ts`) : toute probabilité publiée en a un.
- **Ne jamais committer de secret.** Commits conventionnels (`feat:`, `fix:`, `chore:`…), vérifiés par commitlint.
- **Lire `node_modules/next/dist/docs/`** avant d'utiliser une API Next.js : cette version diffère de ce que l'on croit savoir.

## Stack

- Next.js 16 (version exacte dans `package.json` ; App Router, Cache Components, Turbopack), React 19, TypeScript strict, pnpm, Node 22.
- Tailwind CSS v4 en CSS-first (pas de `tailwind.config`), CSS Modules pour les objets très visuels (carte).
- Zod pour les schémas de domaine ; les types en sont inférés (`z.infer`), jamais redéclarés.
- Motion (`motion/react`) pour les animations ; lucide-react pour les icônes. three pour le sachet en 3D, chargé au premier besoin (écran Boosters, ou ouverture lancée d'un autre écran).
- Vitest + Testing Library. ESLint + Prettier. Husky + lint-staged + commitlint.
- Données : Postgres (Supabase) et Prisma 7 ; l'état du joueur est arbitré par le serveur (actions serveur).

## Commandes

| Commande                      | Rôle                                                          |
| ----------------------------- | ------------------------------------------------------------- |
| `pnpm dev`                    | serveur de développement                                      |
| `pnpm check`                  | typecheck + lint + fallow + tests + build : avant de conclure |
| `pnpm fallow`                 | code mort, duplication, santé (régression = échec)            |
| `pnpm test` / `pnpm test:cov` | tests, avec ou sans couverture                                |
| `pnpm test:db`                | tests d'intégration (Postgres jetable, Docker) et couverture  |
| `pnpm e2e`                    | tests de bout en bout (Playwright, Supabase local)            |
| `pnpm e2e:simule`             | bout en bout sur le serveur simulé (sans Supabase ni base)    |
| `pnpm e2e:site`               | parcours du site public construit (`docs/site.md`)            |
| `pnpm recette`                | captures et contrôles visuels de chaque écran (hors CI)       |
| `pnpm typecheck`              | régénère les types de routes puis `tsc`                       |
| `pnpm icons`                  | régénère les icônes PWA                                       |
| `pnpm clubs:import`           | réimporte les clubs de la saison (Wikipédia, Wikidata)        |
| `pnpm db:deploy` / `db:seed`  | applique les migrations / charge le catalogue en base         |

## Architecture

```
src/
  app/            routes : fines, elles ne font que rendre un écran de feature
    (auth)/       connexion, inscription, mot de passe oublié
    (game)/       toutes les pages du jeu et le compte, sous GameProvider + AppShell + BoosterOpeningProvider
    auth/confirm  retour des liens reçus par e-mail
  components/
    ui/           primitives sans métier (Button, AsyncButton, RoundButton, PaperSheet, PaperSection, RowLink, RewardLabel…)
    layout/       coquille (AppShell : écran-scène, classeur ou page ; ScreenHeader)
  domain/         règles du jeu, pures : club, geo, card, booster, collection, album, power,
                  mission, welcome-mission, reward, pending-rewards, wallet, album-reward, player
  data/
    repositories.ts   contrats d'accès aux données
    catalog/          clubs et albums du jeu : import Wikipédia + régionales indicatives
    player/           règles appliquées à l'état d'un joueur, communes au mock et au serveur
    server/           état du joueur dans Postgres (Prisma), réservé au serveur
    mock/             implémentation en mémoire, pour les tests
    index.ts          catalogue (createCatalogRepositories) et dépôts de test
  features/
    auth/         connexion, inscription, mot de passe, session côté serveur
    game/         état du jeu partagé (GameProvider, GameGate, GameShell) et actions serveur du joueur
    cards/        ClubCard, ClubCrest, CardDialog, inclinaison 3D
    boosters/     écran principal, et module d'ouverture appelable partout (`BoosterOpeningProvider`, `LocalBoosterButton`)
    collection/   échange de doublons contre un booster
    rewards/      panneaux Récompenses et Missions (missions de bienvenue en tête), « Tout récupérer »
    tour/         Le Tour (/tour) : carte de France, objectif, fiche d'une région, rangement des cartes, fête d'un album
    club/         Mon club (/club) : casier, étagère de la saison, rang, caisse de doublons
    binder/       le classeur (/classeur, une adresse par album) : pages de neuf cartes, choix d'album, thèmes
    leaderboard/  classement des collectionneurs (/classement)
    shop/         boutique (/boutique) : échange, lingots, cosmétiques par rayon
    season/       passe de saison (/saison) : rangée des paliers, voie payante
    vip/          pass VIP (/vip) et son badge
    payments/     bouton d'achat, offre de bienvenue, retour de Stripe, webhook
    admin/        administration (/admin), entièrement côté serveur
    site-forms/   formulaires du site public (route `/api/site/…`) : pré-inscrits, partenaires, clubs
    referral/     parrainage (panneau du compte)
    notifications/ abonnement Web Push, tâche planifiée d'envoi
    measure/      accord pour la mesure d'audience (Google Analytics) et pages vues
    legal/        confidentialité et mentions légales (pages publiques)
    install/      « Installer l'application » : invite native (Android, Chrome) ou marche à suivre selon le téléphone
  lib/            utilitaires transverses purs (rng, dates, duration, cn)
  test/           setup et fabriques de test
```

Sens des dépendances : `app → features → (domain, data, components, lib)` ; `data → domain` ; `domain → lib`. Jamais l'inverse.

### Conventions

- Fallow ignore la duplication des pages de texte juridique (`duplicates.ignore` dans `.fallowrc.json`) : des paragraphes de même forme n'y sont pas du code copié.
- Une feature : `components/`, éventuellement `hooks/` et `lib/`, et un `index.ts` qui liste ses seuls exports publics. Une feature entièrement serveur (admin, referral) n'a que `server/index.ts`. N'exporter que ce qui est importé ailleurs : fallow signale tout export inutilisé.
- Un écran s'appelle `XxxScreen`, est un composant client et s'enveloppe dans `<GameGate>` (chargement et erreur y sont gérés une fois).
- Composants en PascalCase, hooks en `useXxx`, schémas Zod en `xxxSchema`, constantes en `SCREAMING_SNAKE_CASE`.
- Pas de nombre magique : une constante nommée et commentée.
- Commentaires en français, pour dire le pourquoi. Textes d'interface en français, vouvoiement, vocabulaire du rugby sans excès.
- Albums = règles (`AlbumRule`), jamais des listes de clubs : c'est ce qui permet à une carte d'appartenir à plusieurs albums.
- La région d'un club se déduit de son département ; elle n'est jamais stockée.
- Un album du classeur montre **une carte par club**, à sa meilleure rareté, avec les exemplaires de cette rareté ; « Dernières cartes » montre une carte par club et par rareté, de la plus récente à la plus ancienne, cartes spéciales en tête. La fiche ouverte au clic (`CardDialog`) montre les quatre raretés : celles obtenues avec leurs exemplaires, à afficher et partager, les autres grisées. Regroupement : `holdingsByClub` (`domain/collection.ts`).
- Tout l'état du joueur passe par `PlayerRepository` : chaque action (ouvrir, acheter, récupérer) renvoie un `PlayerSnapshot` complet, que `GameProvider` publie tel quel. L'interface ne recalcule jamais un solde ou un avancement.
- **Toute action qui attend le serveur le dit** : `AsyncButton` (`components/ui`) montre un témoin et ce qui se passe (`pendingLabel`, « Paiement… »), puis annonce le résultat (`doneMessage`) par `useToast` ; un refus est expliqué par `gameErrorMessage`. Pas de bouton simplement grisé.
- Une récompense a trois états (`RewardStatus`) : `locked`, `claimable`, `claimed`. Elle se récupère par un geste du joueur, jamais automatiquement.
- Les styles des CSS Modules vivent dans `@layer components` pour que les utilitaires Tailwind de l'appelant restent prioritaires.

## Données

- **Catalogue des clubs** (`src/data/catalog`) : source unique du mock et de la base.
  - Du Top 14 à la Fédérale 3 : import de la saison depuis Wikipédia (composition des divisions, couleurs) et Wikidata (commune, département), par leurs API officielles. `pnpm clubs:import` régénère `clubs.wikipedia.json` ; changer `SEASON` dans `scripts/import-clubs/sources.ts` chaque été.
  - Divisions régionales : `clubs.regional.ts`, saisi à la main et **indicatif**, faute de source ouverte. **Masquées pour l'instant** (`HIDDEN_DIVISIONS`, `domain/club.ts`) : `CLUB_CATALOG` ne garde que les divisions jouables (tirage, albums, filtres, classement, seed) ; `FULL_CLUB_CATALOG` les contient toutes. Une carte régionale déjà possédée reste en base mais n'est plus affichée ni comptée.
  - **Fiche d'identité relue à la main pour chaque club** (`data/catalog/identity/`, un fichier par division), appliquée par-dessus l'import : couleurs nommées (`palette.ts`, la dominante d'abord, jusqu'à trois, la troisième en liseré), sigle officiel (4 signes au plus), blason, commune corrigée si Wikidata se trompe, et **source** de chaque information. Pour un joueur, son club c'est toute sa vie : rien n'y est deviné. Un test fait échouer la CI si un club du jeu n'a pas sa fiche. Une seule couleur connue : `oneColor` (blanc en seconde, « à confirmer ») ; aucune source : `unknownColors` (blason gris et blanc, volontairement neutre). Les fiches « à confirmer » sont listées dans la planche de relecture. Changer des couleurs demande un `pnpm db:seed`, la table `clubs` en garde une copie.
  - **Forme récente masquée** (`IS_RECENT_FORM_SHOWN`, `domain/club.ts`) : les résultats du catalogue ne viennent d'aucune source officielle (pas tenus à jour, fictifs pour les régionales). Ni pastilles V / N / D sur les cartes, ni bonus de forme dans la puissance, qui ne dépend que de la division. Elle reviendra avec une source officielle (accord FFR ou ligues, jamais l'aspiration de leurs sites) : remettre la constante à `true`.
  - Détails, limites et mentions à respecter : `docs/data-sources.md`.
- **FFR** : accord pour les **données des clubs** seulement (pas les résultats). `pnpm clubs:ffr` aide à relire les fiches d'identité ; rien n'est appliqué automatiquement. Jamais de clé d'API reprise du code de leur site, **jamais les logos**. Détails : `docs/data-sources.md`.
- **Base** : Postgres chez Supabase, pilotée par Prisma (`prisma/schema.prisma`, migrations dans `prisma/migrations`). Le client généré (`src/generated`) n'est pas versionné.
  - `DATABASE_URL` sert à l'application (pooler en production), `DIRECT_URL` aux migrations. Modèle dans `.env.example`.
  - `pnpm db:deploy` applique les migrations (en production : `production.yml`, à la MEP), `pnpm db:seed` charge le catalogue (rejouable), `pnpm db:migrate` en crée une nouvelle.
  - La sécurité au niveau des lignes est activée sur toutes les tables **sans aucune règle** : la clé publique ne lit rien. Prisma la contourne ; toute action serveur doit donc identifier le joueur par sa session et ne jamais accepter un identifiant venu du navigateur.
  - Les migrations s'écrivent à la main quand Prisma ne peut pas les générer : `migrate dev` et `migrate diff` refusent la clé étrangère vers `auth.users`. `pnpm test:db` les applique sur une base vierge et vérifie qu'elles collent au client.
  - Toute nouvelle table reçoit `ENABLE ROW LEVEL SECURITY` et `REVOKE ALL … FROM anon, authenticated` dans sa migration, puis un contrôle des alertes de sécurité Supabase.
- **Le serveur arbitre tout l'état du joueur** : tirage (hasard cryptographique), réserve de boosters (heure du serveur), missions, récompenses et achats.
  - Chemin d'une action : `GameProvider` → `features/game/lib/server-repositories.ts` → **une seule** action serveur, `playerCommand(méthode, paramètres)` (`features/game/server/actions.ts` : session, débit) → `executePlayerCommand` (`features/game/lib/player-command.ts` : validation Zod de chaque méthode, parrainage après toute ouverture) → `createServerPlayerRepository(userId)` (`@/data/server`) → règles de `data/player/repository.ts` → Postgres. Ajouter une action : skill `player-action`.
  - Chaque action tourne dans une transaction qui verrouille la ligne du joueur (`SELECT … FOR UPDATE`) : deux clics simultanés ne dépensent jamais deux fois le même booster.
  - Les refus prévus (plus de booster, pas assez de lingots, récompense indisponible) reviennent sous forme de code (`ActionResult`), car Next masque le message des erreurs en production ; le navigateur les retransforme en erreurs du domaine. Code, erreur et message vivent ensemble dans `REFUSALS` (`features/game/lib/action-result.ts`).
  - Les règles (`createPlayerRepository`) sont les mêmes pour le mock et pour Postgres : seul le stockage (`PlayerStore`) change.
  - Clubs et albums viennent du catalogue versionné, côté navigateur comme côté serveur. La table `clubs` en est la copie (`pnpm db:seed`) : relancer le seed après chaque `pnpm clubs:import`, sinon une carte tirée peut viser un club absent de la base.
  - L'état du joueur arrive avec la page : `<InitialPlayer>` (`@/features/game/server`, sous `<Suspense>` dans le layout du jeu) le lit côté serveur et le remet au `GameProvider` (`seeded`). Sans lui (session absente, base injoignable), le navigateur le redemande par l'action serveur.
  - Débit limité à 30 actions par joueur toutes les 10 secondes, compté dans Postgres (`rate_limits`, `data/server/rate-limit.ts`) : la même limite pour toutes les instances du serveur. La version en mémoire (`lib/rate-limit.ts`) ne sert qu'aux tests.
  - Les ouvertures de boosters sont consignées dans `booster_openings` (statistiques) ; le domaine signale ces faits par des `PlayerEvent`, que seul le stockage Postgres enregistre.
  - Les tests d'écran injectent `createInMemoryRepositories()` ; les actions serveur (`playerCommand`, `getLeaderboard`) sont remplacées par des doublures dans `src/test/setup.ts`.
- Le jour de jeu (missions) se calcule à l'heure de Paris (`toDayKey`), quel que soit le fuseau du serveur.

## Comptes

- Authentification par e-mail et mot de passe avec **Supabase Auth** et `@supabase/ssr` (cookies). Clients dans `src/lib/supabase`, feature dans `src/features/auth`.
- `src/proxy.ts` (le « middleware » de Next 16) rafraîchit la session à chaque requête et aiguille : sans session, tout mène à `/connexion` ; avec, les pages d'authentification renvoient au jeu. Les chemins sont nommés dans `src/lib/supabase/routes.ts`.
- `createSupabaseServerClient()` commence par `await connection()` : le client lit l'heure (expiration de la session), ce que Cache Components n'autorise qu'au moment de la requête. Tout composant serveur qui lit la session doit être sous `<Suspense>`, **dans sa propre page** : le `<Suspense>` d'un layout ne couvre pas la navigation d'une page à l'autre (voir les pages de `/admin`).
- Dans une transaction Prisma, les requêtes s'enchaînent (`await` l'une après l'autre), jamais en `Promise.all` : elles partagent une seule connexion.
- **Le proxy ne protège aucune donnée.** Côté serveur, l'identité vient uniquement de `getAuthUser()` / `requireAuthUser()` (`@/features/auth/server`), qui vérifient le jeton avec `getClaims()`. Ne jamais utiliser `getSession()` pour autoriser, ni un identifiant venu du navigateur.
- **Écrans gardés en mémoire** : avec Cache Components, Next.js cache (React `<Activity>`) jusqu'à trois écrans quittés, avec leur état, au lieu de les démonter. Toute sortie d'un compte (déconnexion, suppression) se fait donc par un rechargement complet (`window.location.replace`), sinon le compte suivant retrouve l'état du précédent. De même, l'état du joueur envoyé par le serveur avec une page remplace toujours celui gardé en mémoire (`PlayerSeed`).
- La ligne `players` est créée par `ensurePlayerForUser()` (`@/features/auth/server`, qui appelle `ensurePlayer` de `@/data/server`) à la connexion, à l'inscription et au retour d'un lien d'e-mail (`INSERT … ON CONFLICT DO NOTHING`, atomique).
- **Pseudo** obligatoire (`usernameSchema` : 3 à 20 caractères, lettres, chiffres, `.`, `-`, `_`), unique sans tenir compte de la casse (index sur `lower(username)`). Choisi à l'inscription, il attend dans les métadonnées du compte Supabase jusqu'à la création du joueur. Un joueur sans pseudo le choisit avant de jouer (`GameGate` affiche `UsernamePrompt`) ; il se change dans Compte. Seul le pseudo est public, jamais l'adresse e-mail.

- Formulaires : actions serveur + `useActionState`, validation Zod côté serveur (`lib/schemas.ts`), messages en français par code d'erreur (`lib/messages.ts`). Les réponses ne révèlent jamais si une adresse a un compte.
- `/auth/confirm` reçoit les liens des e-mails (confirmation, mot de passe oublié). Toute destination passée dans l'URL passe par `safeNextPath` (chemins internes uniquement).
- Le code réservé au serveur d'une feature s'importe par `@/features/<feature>/server` ; son `index.ts` n'expose que ce qui peut aller au navigateur.

## Accessibilité et mobile

- **Navigation** : trois onglets (`TABS`, `AppShell`), en bas sur téléphone, dans la barre du haut dès `md` : Le Tour, Boosters (à la racine), Mon club. En haut, la progression ouvre le classeur et les lingots mènent à la boutique ; classement, saison et compte s'ouvrent depuis Mon club. Anciennes adresses : `lib/legacy-redirects.ts`.
- **Écran-scène** (`/`, `/tour`, `/club`, `/classeur`) : plein écran, la page ne défile jamais. `AppShell` retire barres et encoches : l'écran prend `h-full`, `100cqh` y vaut la hauteur utile, et un décor en `absolute inset-0` passe sous la barre du haut. Le classeur n'a ni barre ni onglets. Les autres adresses sont des pages qui défilent : `ScreenHeader` avec son Retour, puis des `PaperSection`. Une fiche posée en bas d'une scène efface les onglets du téléphone par `useHiddenTabs` (`components/layout`) ; une fête plein écran efface aussi la barre du haut (`useHiddenHud`).
- **Retour** : `BackButton` (`components/layout`) revient dans l'historique quand on vient d'un autre écran du jeu, sinon à l'écran prévu. Un lien d'album remplace l'adresse (`replace`), sans quoi le Retour referait les albums.
- **Écran gardé en mémoire** : un lien posé dans un panneau le ferme au clic, sinon le joueur le retrouve ouvert à son retour.
- **Panneau** : `PaperSheet` (`components/ui`), papier crème, texte `ink`. Récompenses et missions : `PanelButtons` (`features/rewards`), liste composée par `pendingRewards` (`domain`).
- **Réglages de confort sur l'appareil** (`lib/device-storage.ts`, clé par pseudo) : la carte à la une (`useFeaturedCard`, sinon `bestCard`) et le repère « Nouveau » (`useNewCards` : cartes obtenues depuis la dernière visite des dernières cartes ; sans repère, tout est réputé vu). Jamais une donnée du jeu ; effacé à la suppression du compte (`forgetPlayer`). Tous deux dans `features/cards`, que la coquille, Mon club et le classeur lisent.
- Mobile d'abord, cibles tactiles ≥ 44 px, pas de défilement horizontal de page, encoches respectées (`--hud-height`, `--tabs-height`).
- **iPhone, application installée (iOS 26)** : deux défauts du système sont contournés dans `globals.css` (bande noire en bas, haut flouté) et par `statusBarStyle: "default"`. Ne pas remettre `black-translucent`, ni poser un élément fixe étroit tout en haut de l'écran au-dessus de la bande `StatusBand` (un vrai élément : WebKit ignore un pseudo-élément). Aucun navigateur de bureau ne les reproduit : vérifier sur un iPhone, icône retirée puis remise si le style de barre d'état change.
- Tout effet animé respecte `prefers-reduced-motion`.
- **Sons** (`lib/sounds.ts`, fichiers de `public/sounds` fabriqués par `scripts/sounds/generate.py`) : `prepareSounds` pendant un toucher, puis `playSound` ; `doneSound` sur un `AsyncButton`. Coupés par `SoundToggle` (Compte) ou `SoundButton` (ouverture), réglage de l'appareil. Jamais nécessaires pour comprendre, jamais une erreur s'ils manquent. Pas de fichier son venu d'ailleurs sans ses droits.
- **Installer l'application** : dans Compte (`InstallAppCard`) et par la popin des missions proposées sur téléphone (`WelcomePromptProvider`, `features/rewards`). Invite native quand le navigateur en fournit une (`beforeinstallprompt`, gardée dès le chargement), sinon marche à suivre du téléphone (`installGuide`, `InstallSteps` : Safari, Chrome sur iPhone, Samsung Internet, Android, navigateur intégré à Instagram ou TikTok ; sur iPhone, c'est la condition des notifications), rien une fois le jeu ouvert en mode application.
- Chaque carte porte un nom accessible complet (club, division, puissance, rareté).

## Garde-fous de production

- **Serveur simulé** (`RUGBY_TCG_SIMULATION=1`, `src/lib/simulation.ts`) : réservé aux tests `pnpm e2e:simule`, il contourne la session. `next.config.ts` refuse de se charger s'il est posé avec `NODE_ENV=production` ou sur Vercel. Seuls le proxy et les points d'entrée du jeu (`playerCommand`, `<InitialPlayer>`) le consultent ; ne pas l'étendre à d'autres chemins sans le même garde-fou. Détails : `docs/exploitation.md` (Git, CI et versions).
- **Mesure d'audience** (`lib/measure.ts`, commun au jeu et au site) : rien de Google avant l'accord, refuser aussi simple qu'accepter, adresses nettoyées (`measuredUrl`). Tout autre traceur passe par le même accord. Détails : `docs/exploitation.md`.
- **CSP** (`next.config.ts`) : le navigateur ne parle qu'au site, et à Google Analytics. Toute nouvelle ressource externe (police, image, API) doit y être ajoutée, sinon elle est bloquée sans bruit.
- **Sentry** : aucune donnée personnelle ne part (`scrubEvent`, `src/lib/sentry/options.ts`). Un nouveau champ sensible s'y retire. Un problème rattrapé qui demande un geste humain (paiement à rembourser…) passe par `reportProblem` (`src/lib/sentry/report.ts`) : la console de Vercel ne garde qu'une heure. Où regarder selon le symptôme : `docs/exploitation.md` (Journaux et erreurs).
- **Next.js** : versions exactes, `next` et `eslint-config-next` toujours ensemble ; `pnpm audit --prod` sans faille sur `next`. `next build` qui refuse de se lancer (« SecurityFatalError ») est le signal pour monter de version.
- **Base Supabase injoignable** (`NXDOMAIN`) : le projet gratuit est en pause, bouton **Restore** dans le tableau de bord.
- Coût : zéro. Ne pas ajouter de service payant (Vercel Hobby interdit l'usage commercial : voir `docs/exploitation.md` avant de monétiser).

## Git et suivi

- **`main` = production, `develop` = développement.** On travaille sur une branche qui part de `develop` ; `main` ne reçoit que des fusions depuis `develop`.
- **Un chantier = une issue GitHub.** Branche `<type>/<n>-<sujet>` créée par `gh issue develop <n> --base develop --name <branche> --checkout` ; PR vers `develop` avec `Closes #<n>`, fusionnée en squash.
- Titre de PR vers `develop` = commit conventionnel (il devient le message du squash, vérifié par le job Commits). Modèle : `.github/pull_request_template.md`.
- CI obligatoire sur les deux branches : Qualité, Base de données, Build, Bout en bout, Commits.
- **MEP chaque mardi à 5 h (Paris)**, automatique : release candidate `vX.Y.Z-rc.N`, PR `chore(release): vX.Y.Z` `develop` → `main` fusionnée par commit de fusion quand la CI passe, puis `production.yml` applique les migrations **avant** de déployer sur Vercel, et semantic-release publie `vX.Y.Z`. Dépendances par Renovate, fusionnées seules sur `develop` si la CI passe. Détails et réglages : `docs/exploitation.md` (Mise en production).

## Méthode de travail

1. Lire ce fichier, puis le doc de la zone touchée (« Où lire quoi »).
2. Pour une tâche non triviale, proposer un plan avant de coder.
3. Vérifier dans un vrai navigateur, en largeur mobile, tout changement visible.
4. Finir par le skill `quality-gate`. Mettre à jour ce fichier ou le doc concerné si une convention change.

## Agent skills

### Skills du projet (`.claude/skills/`)

- `new-feature` : nouvel écran ou nouvelle feature.
- `player-action` : nouvelle action qui lit ou modifie l'état du joueur (ouvrir, acheter, récupérer, équiper).
- `paid-product` : nouveau produit payé en euros (Stripe) ou changement de prix.
- `db-migration` : nouvelle table, colonne ou migration Prisma.
- `card-rarity`, `mock-data`, `quality-gate`, plus `supabase` et `supabase-postgres-best-practices`.

### Suivi des tâches

Issues GitHub, en français, avec libellé et jalon. Voir `docs/agents/issue-tracker.md`.

### Libellés de triage

Rôles par défaut (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), plus `bug` et `fonctionnalité`. Voir `docs/agents/triage-labels.md`.

### Documentation du domaine

Contexte unique : `GLOSSARY.md` et `docs/adr/` à la racine. Voir `docs/agents/domain.md`.
