# Rugby TCG

Jeu de cartes à collectionner sur les clubs de rugby français, du Top 14 à la Fédérale 3. Application web installable (PWA), pensée pour le mobile.

**Site : [rugby-tcg.fr](https://rugby-tcg.fr)**, sortie du jeu le 1er février 2027.

```bash
pnpm install
pnpm dev      # http://localhost:3000
pnpm check    # typecheck + lint + tests + build
```

Trois onglets : Le Tour (la carte de France à éclairer), Boosters (l'écran principal) et Mon club (casier, classeur, saison). Il faut une base Postgres et un projet Supabase : variables dans `.env.example`.

- Règles et architecture : [`CLAUDE.md`](CLAUDE.md)
- Cahier des charges : [`docs/spec.md`](docs/spec.md)
- Design : [`docs/design-system.md`](docs/design-system.md)
