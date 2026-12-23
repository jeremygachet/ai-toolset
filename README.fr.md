# Toolset : 129 outils locaux pour Claude Code

[English](README.md)

✨ Inspiré par [JellyKit](https://jellykit.dev/). Leur site mérite une visite.

Toolset est un skill pour Claude Code. Il donne à Claude 129 outils exacts pour calculer, compter des jours, convertir des unités, nettoyer un CSV, contrôler du JSON, découper un PDF, créer et lire des QR codes et des codes-barres, ou vérifier et mettre en forme du SQL. Les calculs se font sur votre ordinateur, et seulement quand vous tapez `/toolset`.

```text
/toolset combien de jours ouvrés du 4 janvier au 26 mars 2027, les deux jours compris, sans jour férié ?
/toolset trie C:/Documents/ventes.csv par montant décroissant
/toolset vat 1200 20 add
/toolset lis le code-barres de C:/Documents/etiquette-ean13.png
/toolset vérifie ce SQL : SELECT * FROM orders WHERE total = NULL
```

**[Lire le guide : installation, utilisation et liste complète](docs/fr/toolset.md)**

## Installer Toolset en une commande

Ce dépôt est une marketplace de plugins pour Claude Code. Il faut Node.js 24 ou plus récent. Dans Claude Code :

```text
/plugin install toolset --marketplace jeremygachet/ai-toolset
```

Avant la version 2.1.275 de Claude Code, il faut deux commandes :

```text
/plugin marketplace add jeremygachet/ai-toolset
/plugin install toolset@jaycreation
```

Puis tapez `/toolset list`. Le nom complet de la commande est `/toolset:toolset`. Pour passer à une nouvelle version : `claude plugin update toolset@jaycreation`.

### Ou construisez-le vous-même

Dans le dossier du projet :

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

## Nouveautés de la v2.3

- **Les outils dans votre navigateur.** Chaque page d'outil du [site](https://jeremygachet.github.io/fr/toolset/) peut maintenant lancer son outil, sur votre appareil : rien de ce que vous écrivez ou choisissez n'est envoyé.
- **Une version navigateur à part.** Les mêmes 129 outils, pour vos propres pages web : voir [son guide](browser/README.md). Installer le skill pour Claude ne l'inclut jamais.
- **Un skill plus léger.** Le programme passe de 12 Mo à 9,5 Mo : `fake_dataset` et `fake_values` n'embarquent plus que les 7 langues qu'ils parlent.

## Nouveautés de la v2.2

- **Fausses données de test.** [`fake_dataset`](docs/fr/outils/fake-dataset-faux-jeux-de-donnees-clients-commandes.md) crée jusqu'à 1 000 lignes d'un tableau tout fait : personnes, clients, utilisateurs, entreprises, adresses, produits, commandes, transactions, articles de blog ou lignes de journal. [`fake_values`](docs/fr/outils/fake-values-generateur-fausses-donnees-colonnes.md) crée des lignes avec les colonnes que vous décrivez. Les deux utilisent Faker, parlent 7 langues, donnent du JSON, du CSV ou du SQL, et redonnent les mêmes lignes avec une `seed`.
- **`random_names` disparaît.** `fake_dataset` avec le jeu `people` le remplace.

## Nouveautés de la v2.1

- **Appels plus rapides avec du texte.** Un outil qui peut lire un fichier, mais qui reçoit seulement du texte, tourne maintenant dans le premier processus. Pour les 38 outils concernés (CSV, JSON, texte, SQL et d'autres), un appel prend environ 131 ms au lieu de 223 ms.
- **Les mêmes réponses.** Un code commun pour les vérifications et les messages d'erreur remplace de nombreuses copies. Les 320 appels de référence donnent exactement les mêmes réponses qu'en v2.
- **Audit de sécurité.** OSV-Scanner, Trivy, Gitleaks et Semgrep n'ont trouvé aucune faille dans le code ni dans les paquets.

## Nouveautés de la v2

- **Démarrage plus rapide.** La plupart des appels tournent dans un seul processus, qui lit un catalogue et ne charge que la famille de l'outil.
- **[Lot](docs/fr/batch.md).** Une demande peut lancer de 1 à 100 appels, avec une réponse pour chacun.
- **Champs multiples.** Un appel peut prendre plusieurs valeurs : `paths` pour les fichiers PDF, `json_paths`, `units`, `kinds`, `algorithms`, `texts` pour plusieurs documents.
- **Outils de codes-barres.** [`read_barcode`](docs/fr/outils/read-barcode-lire-code-barres-image-png-jpeg.md) et [`create_barcode`](docs/fr/outils/create-barcode-creer-code-barres-png-svg.md) gèrent 12 formats, en PNG et en SVG.
- **Outils SQL.** Mettre en forme, vérifier, paramétrer, mettre entre guillemets et transformer des données en SQL. Ils ne font que lire et réécrire le texte, et ne l'exécutent jamais.
- **[`transform_csv`](docs/fr/outils/transform-csv-csv-plusieurs-etapes-en-une-passe.md).** Jusqu'à 20 étapes CSV, avec une lecture et une écriture du tableau.
- **Un programme plus petit et moins de paquets.** Le code et les paquets inutilisés, comme js-yaml, fast-xml-parser, jsbarcode et fflate, ont disparu.

## Que sait faire Toolset ?

| Famille | Outils | Par exemple |
|---|---|---|
| [Calculs et statistiques](docs/fr/toolset.md#calculs-et-statistiques) | 18 | `evaluate_expression`, `percentage`, `percentage_change`, `aspect_ratio`… |
| [Argent, prêts et épargne](docs/fr/toolset.md#argent-prêts-et-épargne) | 16 | `loan`, `mortgage`, `compound_interest`, `simple_interest`… |
| [Unités et écrans](docs/fr/toolset.md#unités-et-écrans) | 4 | `convert_unit`, `convert_number_base`, `screen_ppi`, `image_print_size` |
| [Dates, durées et fuseaux horaires](docs/fr/toolset.md#dates-durées-et-fuseaux-horaires) | 12 | `add_to_date`, `calculate_age`, `date_difference`, `count_working_days`… |
| [Tirages et identifiants](docs/fr/toolset.md#tirages-et-identifiants) | 6 | `random_numbers`, `roll_dice`, `pick_items`, `random_colors`… |
| [Fausses données de test](docs/fr/toolset.md#fausses-données-de-test) | 2 | `fake_values`, `fake_dataset` |
| [Empreintes et encodages de texte](docs/fr/toolset.md#empreintes-et-encodages-de-texte) | 4 | `convert_encoding`, `hash_text`, `decode_jwt`, `inspect_unicode` |
| [Compter et analyser un texte](docs/fr/toolset.md#compter-et-analyser-un-texte) | 7 | `count_text`, `estimate_reading_time`, `analyze_text`, `find_duplicate_words`… |
| [Tableaux CSV](docs/fr/toolset.md#tableaux-csv) | 13 | `analyze_columns`, `validate_csv`, `clean_cells`, `change_delimiter`… |
| [JSON](docs/fr/toolset.md#json) | 11 | `format_json`, `validate_syntax`, `query_path`, `flatten_json`… |
| [Pages de PDF](docs/fr/toolset.md#pages-de-pdf) | 15 | `merge_pdfs`, `split_pdf`, `extract_pages`, `delete_pages`… |
| [Lire un PDF](docs/fr/toolset.md#lire-un-pdf) | 10 | `extract_text`, `count_words`, `compare_text`, `page_sizes`… |
| [QR codes](docs/fr/toolset.md#qr-codes) | 2 | `create_qr`, `read_qr` |
| [Codes-barres](docs/fr/toolset.md#codes-barres) | 2 | `read_barcode`, `create_barcode` |
| [Empreintes et doublons de fichiers](docs/fr/toolset.md#empreintes-et-doublons-de-fichiers) | 2 | `checksum_file`, `find_duplicate_files` |
| [SQL](docs/fr/toolset.md#sql) | 5 | `format_sql`, `check_sql`, `parameterize_sql`, `quote_sql`… |

Chaque outil a [sa fiche](docs/fr/toolset.md#liste-complète-des-129-outils), avec ses paramètres, un exemple et ses limites.

## Ce qui distingue Toolset

- **À la demande.** Claude ne le lance jamais de lui-même.
- **Pas de résultat faux en silence.** Une valeur douteuse donne une erreur qui explique quoi corriger. Une convention qui change le résultat est indiquée.
- **Vos fichiers restent intacts.** Un fichier existant n'est jamais remplacé.

## Utiliser dans une page web

Les mêmes outils tournent aussi dans une page web, sur votre appareil : aucun texte ni aucun fichier n'est envoyé à un serveur. C'est une version à part, construite avec `npm run build:browser` ; installer le skill pour Claude ne l'inclut jamais. Voir [le guide de la version navigateur](browser/README.md).

## Développer

| Commande | Effet |
|---|---|
| `npm test` | Lance tous les tests |
| `npm run typecheck` | Vérifie les types |
| `npm run build` | Construit le skill dans `dist/toolset` |
| `npm run build:plugin` | Reconstruit le skill de la marketplace, dans `plugins/toolset`, qui est enregistré dans le dépôt : à faire à chaque nouvelle version |
| `npm run docs` | Réécrit ce fichier, le guide, les fiches et `llms.txt` |

- `src/tools` contient les définitions des outils, `src/lib` la lecture des demandes et la sécurité des fichiers, `vendor/jellykit` les moteurs.
- `docs-source` contient les textes de la documentation. Ne modifiez pas directement les pages produites : un test échoue quand elles sont périmées.
- Historique : [conception](docs/superpowers/specs/2026-12-18-jellykit-plugin-design.md), [étude de connexion](docs/superpowers/specs/2026-12-20-connection-study.md), [écarts avec JellyKit](docs/fix-ledger/upstream-differences.md).

## Licence et origine

Toolset est sous [licence Apache 2.0](LICENSE), © 2026 Jérémy Gachet (jaycreation).

Les moteurs viennent de [JellyKit](https://github.com/jellykitsite/jellykitsite.github.io), sous [licence MIT](vendor/jellykit/LICENSE), © 2026 Vishal Arora, avec des corrections. Le lecteur de QR codes est [qr](https://github.com/paulmillr/qr), sous [licence MIT](vendor/paulmillr-qr/LICENSE-MIT), © 2023 Paul Miller. Le lecteur de codes-barres est une variante de [@zxing/library](https://github.com/zxing-js/library), sous [licence Apache 2.0](vendor/zxing-js-library/LICENSE), et le générateur de codes-barres est [bwip-js](https://github.com/metafloor/bwip-js), sous [licence MIT](vendor/bwip-js/LICENSE), © 2011-2026 Mark Warren. Toolset n'est affilié ni à JellyKit ni à Anthropic.
