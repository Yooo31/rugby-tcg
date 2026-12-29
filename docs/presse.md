# Dossier de presse et messages de lancement

De quoi présenter Rugby TCG à un club, un média ou un créateur (#191). Sert aussi de base au kit média des partenaires (#119).

> **Avant tout envoi** : le jeu n'est pas ouvert. Attendre que la date soit fixée (#117), puis compléter [ce qui manque](#à-compléter).

## Présentation

**En une phrase.** Rugby TCG, le jeu de cartes à collectionner gratuit sur les clubs de rugby français.

**En un paragraphe.** Dans Rugby TCG, chaque club a sa carte. On ouvre des boosters de cinq cartes, on range ses clubs dans un classeur et on complète la France région par région. Le jeu s'ouvre dans le navigateur du téléphone ou de l'ordinateur et peut s'installer sur l'écran d'accueil, sans passer par un magasin d'applications. Il est développé par une seule personne, Yoan Martins.

Si la fiche d'identité de #186 fixe d'autres mots, ce sont eux qui font foi : les reprendre ici. Toujours écrire « Rugby TCG ».

## Faits vérifiés

| Fait                                                                                                                          | D'où il vient                                              |
| ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 371 clubs, saison 2026-2027                                                                                                   | `src/data/catalog/clubs.wikipedia.json`                    |
| 7 divisions seniors masculines : Top 14 (14), Pro D2 (16), Nationale (14), Nationale 2 (23), Fédérale 1 (48), 2 (96), 3 (160) | même fichier ; `PLAYABLE_DIVISIONS` (`src/domain/club.ts`) |
| Un booster gratuit toutes les 4 heures, réserve de 3, cinq cartes par booster                                                 | `src/domain/booster.ts`                                    |
| Par carte d'un booster gratuit : commune 70 %, rare 22 %, épique 7 %, légendaire 1 %                                          | `RARITY_ODDS` (`src/domain/booster.ts`)                    |
| Toutes les cartes de clubs s'obtiennent sans payer ; achats facultatifs                                                       | `site/src/pages/questions.astro`, `docs/economie.md`       |
| À partir de 15 ans ; accord des parents pour acheter avant 18 ans                                                             | `site/src/pages/questions.astro`                           |

La composition des divisions vient de Wikipédia (CC BY-SA 4.0), les communes de Wikidata : voir `docs/data-sources.md`. D'autres faits à citer (régions, départements) : la page `/clubs/chiffres/` du site (#188). Ces chiffres changent à chaque saison : les relire avant un envoi. Les clubs régionaux, les féminines et les jeunes ne sont pas encore dans le jeu.

## Ce qui rend le jeu différent

- **Les clubs amateurs ont la même place que les autres** : 304 des 371 clubs jouent en Fédérale.
- **La rareté ne dépend pas du niveau** : un club de Fédérale 3 peut sortir en légendaire, avec les mêmes chances qu'un club de Top 14.
- **On collectionne des clubs, pas des joueurs** : ni photo ni nom de joueur sur les cartes.
- **Les cartes n'ont pas de valeur en argent** : ni revente, ni échange contre de l'argent.

## Visuels

Pour un partenaire, joindre le kit média : `site/public/kit-media-rugby-tcg.pdf`.

Les blasons sont dessinés pour le jeu : aucun n'est un logo officiel. Le préciser à qui publie une carte.

| Visuel                                 | Fichier                             | Taille     |
| -------------------------------------- | ----------------------------------- | ---------- |
| Image de partage (cartes et booster)   | `site/public/partage.jpg`           | 1200 × 630 |
| Le Tour, la carte de France            | `site/public/accueil/tour.webp`     | 440 × 547  |
| Un booster                             | `site/public/accueil/boosters.webp` | 440 × 547  |
| Le classeur                            | `site/public/accueil/classeur.webp` | 440 × 547  |
| La carte de chaque club (371 fichiers) | `site/public/cartes/<club>.webp`    | 320 × 448  |
| Logo                                   | `public/icons/icon-512.png`         | 512 × 512  |

L'image de partage porte « Bientôt disponible » : la refaire à l'ouverture. Les captures conviennent au web, pas à l'impression.

## Éditeur et contact

- **Éditeur** : Yoan Martins, entrepreneur individuel (micro-entreprise), à Plaisance-du-Touch, en Haute-Garonne. Source : `src/features/legal/lib/editor.ts`.
- **Contact** : contact@yoanmartins.fr
- **Site** : rugby-tcg.fr ; le jeu : app.rugby-tcg.fr. Clubs : `/espace-clubs/`. Partenaires : `/partenaires/`.
- **Indépendance** : Rugby TCG n'est ni un jeu officiel, ni lié à la FFR, à la LNR ou aux clubs cités.

## À compléter

Rien n'est inventé en attendant : une ligne vide ne se met pas dans un message.

- Date de lancement (#117) :
- Chiffres d'audience, avec leur date (tableau de bord `/admin`) :
- Comptes officiels (#186) :
- Captures en haute définition pour l'impression :

## Messages

Remplacer tout ce qui est entre crochets, et ajouter une phrase qui ne vaut que pour ce destinataire. Sans elle, ne pas envoyer.

### Club amateur

> Bonjour,
>
> Je m'appelle Yoan, je suis développeur et je crée seul Rugby TCG, un jeu de cartes gratuit sur les clubs de rugby français. [Nom du club] y a déjà sa carte : je vous la joins.
>
> [Une phrase sur le club.]
>
> Le blason est un dessin fait pour le jeu, pas votre logo. Si une couleur ou la ville est fausse, dites-le-moi et je corrige.
>
> Le jeu ouvre le [date] sur rugby-tcg.fr. Si la carte vous plaît, vous pouvez la partager avec vos supporters. Et si vous préférez que je change quelque chose, répondez-moi simplement.
>
> Bonne saison à vous,
> Yoan Martins

### Média rugby

> Bonjour,
>
> Je m'appelle Yoan Martins, je suis développeur en Haute-Garonne. Je crée seul Rugby TCG, un jeu de cartes à collectionner gratuit sur 371 clubs français, dont 304 de Fédérale.
>
> Je vous écris parce que [article ou rubrique précise]. Un club de Fédérale 3 y a les mêmes chances de sortir en carte légendaire qu'un club de Top 14, et cela peut parler à vos lecteurs.
>
> Le jeu ouvre le [date] sur rugby-tcg.fr. Il est indépendant, sans lien avec la FFR ni la LNR. Je peux vous envoyer des visuels, vous le montrer ou répondre à vos questions.
>
> Merci de votre lecture,
> Yoan Martins

### Créateur ou podcast

Vouvoyer par défaut ; cette version tutoie, pour qui tutoie son public.

> Salut [nom public],
>
> Je suis Yoan, développeur. Je fais seul Rugby TCG, un jeu de cartes gratuit sur les clubs français, du Top 14 à la Fédérale 3. J'ai pensé à toi après [vidéo ou épisode précis].
>
> Le jeu ouvre le [date] sur rugby-tcg.fr. Si tu as envie d'ouvrir quelques boosters et de me dire ce que tu en penses, ton avis m'intéresse, même s'il est mauvais. Tu en parles ou non, comme tu veux.
>
> Merci,
> Yoan

### Communauté (forum, groupe, Discord)

Lire d'abord les règles du lieu sur la promotion, et demander aux modérateurs en cas de doute.

> Bonjour à tous,
>
> Je précise d'abord que je suis l'auteur du jeu dont je parle. Je développe seul Rugby TCG, un jeu de cartes à collectionner gratuit sur 371 clubs de rugby français, du Top 14 à la Fédérale 3. Il y a des achats facultatifs, mais toutes les cartes de clubs s'obtiennent sans payer.
>
> Il ouvre le [date] sur rugby-tcg.fr. Je cherche surtout des retours : votre club est-il là, ses couleurs sont-elles bonnes, qu'est-ce qui vous manque ?
>
> Je lis toutes les réponses.

## Règles d'envoi

- **Le lien porte sa provenance** : `https://rugby-tcg.fr/?utm_source=club-tournefeuille`, pour savoir ce qui amène du monde (`/admin/site`).
- **Un message à la fois**, écrit pour son destinataire. Pas d'envoi en masse, une seule relance au plus.
- **Pas de faux avis**, ni de compte qui cache qu'on est l'auteur.
- **Tout partenariat est signalé**, dans le jeu comme dans la publication : argent, cadeau ou avantage offert.
- **Rien qui laisse croire à un jeu officiel** : ni logo de club, de la FFR ou de la LNR, ni « partenaire de ».
- **La liste des contacts et leurs réponses restent hors de ce dépôt**, qui est public.
- Un refus ou une demande de ne plus écrire se respecte tout de suite.
