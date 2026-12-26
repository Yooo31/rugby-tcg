<!-- Titre : un commit conventionnel (`feat(boosters): …`). Vers develop, il devient le message du squash, lu par semantic-release. -->

## Quoi et pourquoi

<!-- Ce que change la PR, et la raison. -->

## Vérifié

- [ ] `pnpm check`
- [ ] `pnpm test:db` (si la base ou `src/data/server` changent)
- [ ] `pnpm e2e` ou testé dans un navigateur en 390 px (si l'interface change)
- [ ] `CLAUDE.md`, `docs/mecaniques.md` ou `GLOSSARY.md` à jour (si une règle, une mécanique ou un terme change)

Closes #<!-- numéro de l'issue -->
