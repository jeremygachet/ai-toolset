# Toolset : {{COUNT}} outils locaux pour Claude Code

[English](README.md)

Toolset est un skill pour Claude Code. Il donne à Claude {{COUNT}} outils exacts pour calculer, compter des jours, convertir des unités, nettoyer un CSV, contrôler du JSON, découper un PDF, ou créer et lire des QR codes. Les calculs se font sur ton ordinateur, et seulement quand tu tapes `/toolset`.

```text
/toolset combien de jours ouvrés du 4 janvier au 26 mars 2027, les deux jours compris, sans jour férié ?
/toolset trie C:/Documents/ventes.csv par montant décroissant
/toolset vat 1200 20 add
```

**[Lire le guide : installation, utilisation et liste complète](docs/fr/toolset.md)**

## Installer Toolset en trois commandes

Il faut Claude Code et Node.js 24 ou plus récent. Dans le dossier du projet :

```powershell
npm ci --ignore-scripts
```

```powershell
node scripts/build-skill.mjs "$HOME/.claude/skills/toolset"
```

Puis, dans Claude Code :

```text
/toolset list
```

## Que sait faire Toolset ?

| Famille | Outils | Par exemple |
|---|---|---|
{{FAMILIES}}

Chaque outil a [sa fiche](docs/fr/toolset.md#liste-complète-des-{{COUNT}}-outils), avec ses paramètres, un exemple et ses limites.

## Ce qui distingue Toolset

- **À la demande.** Claude ne le lance jamais de lui-même.
- **Pas de résultat faux en silence.** Une valeur douteuse donne une erreur qui explique quoi corriger. Une convention qui change le résultat est indiquée.
- **Tes fichiers restent intacts.** Un fichier existant n'est jamais remplacé.

## Développer

| Commande | Effet |
|---|---|
| `npm test` | Lance tous les tests |
| `npm run typecheck` | Vérifie les types |
| `npm run build` | Construit le skill dans `dist/toolset` |
| `npm run docs` | Réécrit ce fichier, le guide, les fiches et `llms.txt` |

- `src/tools` contient les définitions des outils, `src/lib` la lecture des demandes et la sécurité des fichiers, `vendor/jellykit` les moteurs.
- `docs-source` contient les textes de la documentation. Ne modifie pas directement les pages produites : un test échoue quand elles sont périmées.
- Historique : [conception](docs/superpowers/specs/2026-12-18-jellykit-plugin-design.md), [étude de connexion](docs/superpowers/specs/2026-12-20-connection-study.md), [écarts avec JellyKit](docs/fix-ledger/upstream-differences.md).

## Licence et origine

Toolset est sous [licence Apache 2.0](LICENSE), © 2026 Jérémy Gachet (jaycreation).

Les moteurs viennent de [JellyKit](https://github.com/jellykitsite/jellykitsite.github.io), sous [licence MIT](vendor/jellykit/LICENSE), © 2026 Vishal Arora, avec des corrections. Le lecteur de QR codes est [qr](https://github.com/paulmillr/qr), sous [licence MIT](vendor/paulmillr-qr/LICENSE-MIT), © 2023 Paul Miller. Toolset n'est affilié ni à JellyKit ni à Anthropic.
