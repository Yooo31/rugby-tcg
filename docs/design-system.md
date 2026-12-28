# Design system — « Stade de nuit »

## L'idée

Un match en nocturne : la nuit autour, la pelouse éclairée, la craie des lignes, l'or du trophée. L'écran s'efface pour laisser la vedette à l'objet de collection, la carte.

## Tokens (`src/app/globals.css`)

| Rôle       | Token                                           | Valeur                          |
| ---------- | ----------------------------------------------- | ------------------------------- |
| Fond       | `night`                                         | `#05090d`                       |
| Surfaces   | `surface`, `surface-raised`, `surface-hover`    | `#0b131a` → `#1a2834`           |
| Traits     | `line`, `line-strong`                           | blanc à 8 % et 16 %             |
| Texte      | `chalk`, `chalk-muted`, `chalk-faint`           | `#eef4f0`, `#93a4ad`, `#5f707a` |
| Action     | `pitch`                                         | `#37d67f`                       |
| Récompense | `gold`, `gold-deep`                             | `#f2c14e`…                      |
| Papier     | `paper`, `paper-tile`, `paper-line`             | `#f7f1dc`, `#ebe0bd`, `#cfc29a` |
| Encre      | `ink`, `ink-muted`, `danger-ink` (sur papier)   | `#1c2b22`, `#4b5b50`, `#a3182a` |
| Secondaire | `turf`, `turf-deep` (boutons, ronds)            | `#2b5849`, `#153429`            |
| Le Tour    | `field-dark` → `field-blazing`, `soil`, `stand` | pelouse qui s'éclaire           |
| Coquille   | `scene`, `tabs`, `hud`                          | `#082019`, `#061a13`…           |
| Stade      | `stadium-*`, `lawn`, `lawn-deep`, `floodlight`  | tribune, pelouse, projecteurs   |
| Alerte     | `alert` (pastille de nombre)                    | `#d92a41`                       |
| Vestiaire  | `wood-*`, `tiles`, `locker-*`, `slate`          | bois, murs, casier, ardoise     |
| Raretés    | `rarity-common`, `-rare`, `-epic`, `-legendary` | gris, bleu, violet, or          |

- **Vert pelouse** : l'action principale et la progression. **Or** : ce qui se gagne (nouveauté, album terminé, légendaire). Ne pas les intervertir.
- Typographie : **Barlow Condensed** (titres, chiffres, boutons ; capitales pour les titres de page seulement) et **Geist** (texte courant).
- Utilitaires maison : `paper` (bloc de papier crème), `pitch-ground` (décor des pages), `panel` (bloc sombre : administration, connexion, pages légales), `eyebrow` (sur-titre), `skeleton`, `scrollbar-none`.
- Tailles de texte entre deux crans de l'échelle : `text-tab`, `-section`, `-panel`, `-feast`, `-summary`, `-struck`. En ajouter une se fait dans `globals.css` **et** dans `cn` (`lib/utils.ts`), sinon elle passe pour une couleur.
- Un composant qui sert sur papier et sur fond sombre se décline par la variante `on-paper:` (voir `TextField`). Est papier tout ce qui porte `paper` ou `bg-paper` : le contour de focus y devient vert sombre.

## La carte

Format 5:7. De haut en bas : division et puissance, blason, nom, ville et département, forme récente et rareté. Le fond porte un halo à la couleur principale du club et les anneaux de maillot à sa couleur secondaire.

| Rareté     | Finition                                                           |
| ---------- | ------------------------------------------------------------------ |
| Commune    | cadre acier mat                                                    |
| Rare       | cadre bleu brillant, reflet qui suit le pointeur                   |
| Épique     | cadre violet, feuille holographique                                |
| Légendaire | cadre or en rotation, holographie animée, scintillements, nom doré |

Sous 140 px de large, le nom de la rareté laisse la place à un à quatre losanges : elle se lit sans la couleur. L'emplacement d'une carte manquante (`CardSlot`) est imprimé sur le papier crème.

La carte s'incline vers le doigt ou la souris, avec un reflet de lumière. Détails dans le skill `card-rarity`.

## Mise en page

- Mobile d'abord. Contenu centré, 72 rem au plus.
- Navigation : trois onglets, en bas sur mobile, dans la barre du haut à partir de `md`.
- Écran-scène (Boosters, Le Tour, Mon club, classeur) : un objet vedette, plein écran, rien ne défile.
- Le Tour : la pelouse s'éclaire par paliers avec l'avancement, or au complet, hachures sans club ; le chiffre dit toujours la même chose que la couleur.
- Rangement : après toute ouverture, les cartes volent vers leur région sur Le Tour ; le compteur monte à leur arrivée. Une région ou un panneau touché abrège le vol.
- Fête d'un album au complet (région, division, France ; jamais un département) : seulement ceux que l'ouverture vient de terminer, l'un après l'autre, jamais par-dessus autre chose. Fermée, la récompense attend dans Récompenses.
- Boosters : deux ronds au plus (Récompenses, Missions) ; l'offre de bienvenue est une étiquette accrochée au bord gauche, avec son prix ; « Probabilités » est un lien discret, toujours visible (obligation d'information).
- Classeur : couverture de cuir (ou thème d'album équipé), pages de papier crème de neuf pochettes qui remplissent la hauteur ; trois pages montées au plus. Les étiquettes (« Nouveau », exemplaires) se posent sous la carte.
- Sur le papier, une jauge est `onPaper` (ni le vert vif ni l'or n'y ont assez de contraste).
- Panneau : `PaperSheet`, papier crème et liseré pointillé ; il monte du bas, ou se pose au centre sur grand écran.
- Une page (boutique, saison, VIP, classement, compte) défile sur la pelouse : un `ScreenHeader` (bouton Retour et titre), puis des blocs `PaperSection`. Ce qui se compte en dizaines glisse à l'horizontale (paliers, cosmétiques). Une telle rangée est `relative`, sinon ses textes `sr-only` élargissent la page. Le pass VIP est le seul bloc nuit et or.
- Cibles tactiles de 44 px au moins ; action principale en bas, à portée de pouce.

## Mouvement

Courbe `ease-out-expo`, durées courtes (200 à 700 ms). Le mouvement sert un événement : le sachet qui s'ouvre, la carte qui se retourne, la jauge qui avance. Tout s'éteint sous `prefers-reduced-motion`.

## Poids

- Visuels du sachet (`public/boosters`, WebP) : 64 Kio au plus de face, 176 Kio pour l'impression 3D, 32 Kio pour la finition, 16 Kio pour les plis. Un test (`pack-assets.test.ts`) fait échouer la CI au-delà.
- three.js (≈ 130 Kio compressés) ne se charge qu'avec la scène du sachet (`import()` dans `usePackScene`), donc seulement sur l'écran Boosters, et seulement une fois la page chargée et au calme (`afterPageIdle`, `page-idle.ts`) : l'image fixe du sachet s'affiche d'abord ; la recette le vérifie.
- Premier affichage (#169) : l'écran Boosters rend ses sachets dès le HTML du serveur (pas de squelette) et les garde à l'arrivée du joueur, image du sachet choisi en `fetchPriority="high"` ; l'état du jeu arrive en transition (`GameProvider`), que React découpe en tranches ; Motion ne charge que `domAnimation` (`LazyMotion`, composants `m.*` importés de `motion/react-m`, jamais `motion.*`) ; Sentry retire du bundle traces et messages de débogage (`bundleSizeOptimizations`). Polices : les six faces de Barlow restent préchargées, sans quoi le titre de l'objectif du Tour change de police après coup (LCP et décalage).
- La scène s'arrête d'elle-même sur un appareil trop lent (`frame-budget.ts`) : le sachet reste alors immobile. Une seule image de plus de 500 ms suffit (1,5 s pendant les trois premières, où shaders et textures arrivent) ; sinon la médiane de huit images au-delà de 80 ms. Une boucle suspendue (onglet masqué, sachet hors de l'écran, ouverture) repart de zéro.

## Recette visuelle

`pnpm recette` (Supabase local, comme `pnpm e2e`) capture chaque écran sur Pixel 7, iPhone 14 (moteur Chromium) et bureau, dans `recette-captures/` (ignoré par git), et vérifie : aucun défilement horizontal (y compris en 360×600 et 390×844), console et CSP sans erreur, three.js absent hors de l'écran Boosters, plus aucune animation en boucle sous `prefers-reduced-motion`, écran « Hors-jeu » hors ligne. Les cibles de moins de 44 px sont notées dans le rapport, sans faire échouer. Pas de captures de référence versionnées : le tirage, l'heure et la 3D rendent chaque image différente. Hors de la CI obligatoire.

**Performance (Lighthouse mobile)**, objectif ≥ 90 sur `/`, `/tour`, `/classeur` (au moins 85), accessibilité et bonnes pratiques à 100 :

1. Construire et lancer l'application comme les e2e, sur un port libre : variables de `e2eEnv()` (`scripts/e2e/env.mjs`, avec `E2E_PORT=3169`), puis `pnpm build && pnpm exec next start --port 3169`.
2. Créer un joueur par `/inscription` avec Playwright (comme `signUp` dans `e2e/helpers.ts`) et écrire ses cookies dans un fichier JSON `{"Cookie": "nom=valeur; …"}`.
3. Pour chaque page, trois passes `lighthouse http://localhost:3169<page> --chrome-flags="--headless=new" --extra-headers=<fichier> --only-categories=performance,accessibility,best-practices` (préréglage mobile par défaut, limitation simulée), Chromium de Playwright en `CHROME_PATH`, et retenir la médiane.
4. Machine au calme (charge moyenne sous 3) : la limitation simulée multiplie la durée des tâches observées, un autre build en parallèle fait perdre 10 à 20 points.

Sans carte graphique, Chromium sans tête ne crée pas de contexte WebGL : three.js l'écrit en console et les bonnes pratiques de `/` tombent à 96 ; avec une carte graphique, 100.

## Ton

Français, vouvoiement, clins d'œil au rugby dans les titres (« Coup d'envoi », « En-avant ! », « Vestiaire vide »), consignes claires dans les boutons (« Ouvrir le booster »).
