---
title: "Clean, sort and merge a CSV in several steps, in one go"
description: "Runs up to 20 CSV steps in a row: clean cells, remove duplicates, fill gaps, sort, merge or split columns. The table is read once and written once."
lang: fr
---

[English](../../tools/transform-csv-csv-several-steps-one-pass.md)

# Clean, sort and merge a CSV in several steps, in one go

`transform_csv` runs several CSV steps on one table, one after the other: clean the cells, remove duplicates, fill or drop missing values, sort and filter, merge or split columns, change the separator or the layout. The file is read once and written once, and each step works on the table that the step before gave.

Outil `transform_csv` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `transform_csv` ?

- Prepare an export in one request: remove duplicates, then sort, instead of three separate calls.
- Save the result in a single new file, without the files in between.
- Test a chain of steps on a small text before you run it on a large file.

## Comment lancer `transform_csv` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset remove duplicates from C:/Documents/ventes.csv then sort by amount descending
/toolset clean C:/Documents/contacts-a-nettoyer.csv, remove empty rows and save to C:/Documents/contacts.csv
/toolset in one pass: remove duplicates, sort by date and split the name column
```

Ou appelle cet outil directement par son nom :

```text
/toolset transform_csv C:/Documents/ventes.csv semicolon true
```

## Quels paramètres donner à `transform_csv` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donne `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | What separates the cells of the input: `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space` or `auto`. `auto` finds it, and fails when several fit. It is the delimiter of the whole chain. |
| `has_header` | `true` ou `false` | Non | `true` if the first row holds the column names. Default: `true`. Steps that name columns need it. |
| `steps` | liste : `operation` `clean_cells`, `handle_duplicates`, `fill_or_drop_missing`, `sort_filter`, `merge_columns`, `split_column`, `change_delimiter`, `format_layout` ; `args` (facultatif) objet | Oui | The steps, from 1 to 20, in order. Each step is `{"operation": ..., "args": {...}}`. `operation` is one of `clean_cells`, `handle_duplicates`, `fill_or_drop_missing`, `sort_filter`, `merge_columns`, `split_column`, `change_delimiter` or `format_layout`. `args` holds the fields of that tool, without `delimiter` and `has_header`, which are given once above. For the fields of a step, see the page of its tool. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `transform_csv`

You ask: "Remove the duplicates from C:/Documents/ventes.csv, then sort it by amount, from the highest to the lowest."

Paramètres envoyés :

```json
{
  "path": "C:/Documents/ventes.csv",
  "delimiter": "semicolon",
  "steps": [
    {
      "operation": "handle_duplicates",
      "args": {
        "mode": "remove"
      }
    },
    {
      "operation": "sort_filter",
      "args": {
        "sort_column": "Montant",
        "sort_direction": "desc",
        "sort_type": "number",
        "decimal_separator": "comma"
      }
    }
  ]
}
```

Réponse de l'outil :

```json
{
  "operation": "transform_csv",
  "result": {
    "rows": 4,
    "columns": 4,
    "steps": [
      {
        "step": 1,
        "operation": "handle_duplicates",
        "rows": 4,
        "columns": 4
      },
      {
        "step": 2,
        "operation": "sort_filter",
        "rows": 4,
        "columns": 4
      }
    ]
  },
  "assumptions": [
    "The first record was read as the column names.",
    "Step 1 (handle_duplicates): Rows are duplicates when all columns are the same. Capitals count; accents and spaces count.",
    "Step 1 (handle_duplicates): The first row of each group is kept.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong.",
    "rows does not count the header. The steps run in order, and each one reads the table that the step before gave."
  ],
  "untrusted_content": "Client;Ville;Montant;Date\nPetit;Paris;2300,10;2026-12-15\nDurand;Lyon;1200,50;2026-12-03\nMartin;Nîmes;450,25;2026-12-01\nLefèvre;Orléans;80,00;2026-12-10"
}
```

Two steps ran on one reading of the file. The first removed the duplicate row, so 5 rows became 4. The second sorted the amounts as numbers with a decimal comma: 2300,10 comes first. The table is in `untrusted_content`. Add `output_path` to save it to a new file.

## À savoir

- The steps run in order, and each one reads the table that the one before gave. Put a sort after a clean-up, not before.
- If a step fails, nothing is written. The error names the step, such as `Step 2 (sort_filter)`, and says which field to correct.
- The steps `analyze_columns`, `validate_csv`, `csv_to_json` and `json_to_csv` are not part of a chain: they do not give back a table.
- An existing file is never replaced. The saved file is UTF-8 without a byte order mark: import it as UTF-8 in Excel.
- `rows` does not count the header line.

## Questions fréquentes

### What is the difference with running the tools one by one?

The table is read once and written once, so a chain of steps is faster and leaves no file in between. The result is the same as running the same tools in order.

### How many steps can I chain?

From 1 to 20. If you need more, run a second request on the file that the first one saved.

### Which fields does a step take?

The same as its tool, except `delimiter` and `has_header`. For example, `sort_filter` takes `sort_column`, `sort_direction`, `sort_type` and `decimal_separator`. The page of each tool lists them.

## Outils proches

- [Supprimer les doublons d'un fichier CSV](handle-duplicates-supprimer-doublons-csv.md) : `handle_duplicates`
- [Trier et filtrer un fichier CSV par colonne](sort-filter-trier-filtrer-lignes-csv.md) : `sort_filter`
- [Nettoyer un fichier CSV : espaces en trop, lignes vides, N/A](clean-cells-nettoyer-espaces-lignes-vides.md) : `clean_cells`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-128-outils)
