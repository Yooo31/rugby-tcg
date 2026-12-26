# Suivi des tâches : GitHub

Les issues et les specs de ce dépôt sont des issues GitHub (`github.com/Yooo31/rugby-tcg`). Toutes les opérations passent par la CLI `gh`, qui déduit le dépôt de `git remote`.

## Conventions du projet

- **Un chantier = une issue**, avec un libellé (voir `triage-labels.md`) et un jalon : « Mise en ligne », « MEP V1 » ou « Après V1 ».
- **Titre et corps en français.** Le titre suit la forme d'un commit conventionnel (`feat(boosters): …`).
- **Branche** : part de `develop`, porte le numéro de l'issue, créée par `gh issue develop <n> --base develop --name <type>/<n>-<sujet> --checkout`.
- **PR** vers `develop`, avec `Closes #<n>` ; fusion en squash. L'issue se ferme quand `develop` arrive sur `main`.

## Commandes

- **Créer** : `gh issue create --title "..." --body "..." --label "..." --milestone "..."` (corps multiligne par heredoc).
- **Lire** : `gh issue view <n> --json number,title,body,labels,milestone,comments`.
- **Lister** : `gh issue list --state open --json number,title,labels,milestone --jq '.[] | {number, title, labels: [.labels[].name], milestone: .milestone.title}'`, filtré par `--label`, `--milestone`.
- **Sous-issue** : `gh issue create --parent <parent> ...`, ou `Part of #<parent>` en tête du corps.
- **Commenter** : `gh issue comment <n> --body "..."`.
- **Libellés** : `gh issue edit <n> --add-label "..."` / `--remove-label "..."`.
- **Fermer** : `gh issue close <n> --comment "..."`.

GitHub partage une seule numérotation entre issues et PR : un `#42` nu se résout par `gh pr view 42`, puis `gh issue view 42`.

## Les PR comme demandes

**PR comme surface de demande : non.** _(Passer à `yes` si des PR externes doivent entrer dans la file de `/triage`.)_

## Quand un skill dit « publier sur le suivi »

Créer une issue GitHub, en français, avec libellé et jalon.

## Quand un skill dit « récupérer le ticket »

Le lire comme dans **Lire** ci-dessus.

## Wayfinder

Utilisé par `/wayfinder`. La **carte** est une issue libellée `wayfinder:map` ; ses **tickets** en sont des sous-issues, libellées `wayfinder:<type>` (`research`, `prototype`, `grilling`, `task`).

- **Blocage** : dépendances natives de GitHub, `gh api --method POST repos/Yooo31/rugby-tcg/issues/<enfant>/dependencies/blocked_by -F issue_id=<id-base-du-bloquant>` (`gh api repos/Yooo31/rugby-tcg/issues/<n> --jq .id`). À défaut, une ligne `Blocked by: #<n>` en tête du corps.
- **Frontière** : sous-issues ouvertes de la carte, sans bloquant ouvert ni assigné ; la première dans l'ordre de la carte gagne.
- **Prendre** : `gh issue edit <n> --add-assignee @me`, première écriture de la session.
- **Résoudre** : `gh issue comment <n> --body "<réponse>"`, `gh issue close <n>`, puis un pointeur (résumé + lien) dans « Decisions so far » de la carte.
