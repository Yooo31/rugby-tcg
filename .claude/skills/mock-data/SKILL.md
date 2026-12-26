---
name: mock-data
description: Ajouter ou corriger des clubs, réimporter une saison, toucher au catalogue (src/data/catalog), au script d'import (scripts/import-clubs), aux dépôts fictifs ou au remplissage de la base. À utiliser pour tout travail sur les données de clubs.
---

# Données de clubs

Lire d'abord `docs/data-sources.md` : sources, licences, limites.

## Où vit quoi

| Sujet                             | Fichier                                                                       |
| --------------------------------- | ----------------------------------------------------------------------------- |
| Clubs du Top 14 à la Fédérale 3   | `src/data/catalog/clubs.wikipedia.json` — **généré, ne pas éditer à la main** |
| Clubs régionaux (indicatifs)      | `src/data/catalog/clubs.regional.ts`                                          |
| Assemblage du catalogue           | `src/data/catalog/index.ts` (`CLUB_CATALOG`)                                  |
| Fiches d'identité (relues)        | `src/data/catalog/identity/`, couleurs nommées dans `palette.ts`              |
| Aide à la relecture (FFR)         | `scripts/import-clubs/clubs.ffr.json`, par `pnpm clubs:ffr`                   |
| Import Wikipédia + Wikidata       | `scripts/import-clubs/`                                                       |
| Corrections manuelles de l'import | `scripts/import-clubs/overrides.ts`                                           |
| Remplissage de la base            | `prisma/seed.ts`                                                              |

## Corriger un club

Ne pas modifier le JSON : il serait écrasé au prochain import.

- Couleurs, sigle, blason, commune : la **fiche d'identité** du club (sous `src/data/catalog/identity/`, dans le fichier de sa division), avec la source de chaque information. Rien n'y est deviné : une seule couleur connue, `oneColor` ; aucune source, `unknownColors`.
- Club absent de Wikidata ou à écarter : `LOCATION_OVERRIDES` et `EXCLUDED_CLUBS` dans `scripts/import-clubs/overrides.ts`, avec la raison.
- Couleur mal lue par l'import : `colors.ts` et son cas dans `colors.test.ts`.

Puis `pnpm clubs:import` si l'import a changé, `pnpm test` (un club du jeu sans fiche fait échouer `identity.test.ts`), et `pnpm db:seed` : la table `clubs` garde une copie des couleurs.

## Ajouter un club régional

Une ligne dans `clubs.regional.ts`, sous sa division :

```ts
["identifiant-stable", "Nom du club", "Ville", "31", "#c8102e", "#111111"],
```

L'identifiant est en kebab-case, unique, et ne change jamais : les cartes des joueurs y font référence.

## Règles

- Passer uniquement par des sources ouvertes et leurs API officielles, à rythme lent. Ne jamais aspirer les sites de la FFR.
- Toute fonction qui transforme du texte en donnée va dans `parse.ts` ou `colors.ts`, pure et testée ; le réseau reste dans `http.ts`, `wikipedia.ts`, `wikidata.ts`.
- Un club dont l'identifiant change est un autre club pour la base : `pnpm db:seed` retire l'ancien seulement si personne ne le possède.
- Une mission ne doit jamais porter sur une division trop peu fournie pour être réalisable en une journée (`MISSION_POOL`).

## Dépôts fictifs

Les dépôts en mémoire (`src/data/mock`, `createInMemoryRepositories()` de `@/data`) ne servent qu'aux tests : ils appliquent les mêmes règles que Postgres (`createPlayerRepository`), seul le stockage change. Le jeu lui-même passe toujours par le serveur (voir `CLAUDE.md`, Données).
