# Documentation du domaine

Comment les skills d'ingénierie lisent la documentation du domaine de ce dépôt. Dépôt à **contexte unique**.

## Avant d'explorer, lire

- **`GLOSSARY.md`** à la racine : le vocabulaire du jeu (carte, rareté, puissance, booster, lingot, album…).
- **`docs/adr/`** : les décisions qui touchent la zone de travail.
- Pour le produit : `docs/spec.md` ; pour l'économie : `docs/economie.md` ; pour les sources de données : `docs/data-sources.md`.

Si l'un de ces fichiers manque, continuer sans le signaler : `/domain-modeling` les crée au moment où un terme ou une décision se fixe.

## Employer le vocabulaire du glossaire

Tout concept du domaine nommé dans un livrable (titre d'issue, proposition de refactorisation, hypothèse, nom de test) prend le terme de `GLOSSARY.md`, jamais un synonyme listé sous _À éviter_. Le code et l'interface sont en français : le glossaire aussi.

Un concept absent du glossaire est un signal : soit on invente un mot que le projet n'emploie pas (à revoir), soit il y a un vrai manque (à noter pour `/domain-modeling`).

## Signaler les conflits avec un ADR

Un livrable qui contredit un ADR le dit explicitement :

> _Contredit l'ADR-0003 (arbitrage serveur), mais mérite d'être rouvert parce que…_
