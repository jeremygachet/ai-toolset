---
title: "Remove duplicate rows from a CSV file, or mark them"
description: "Removes, isolates or marks duplicate rows in a CSV file, across all columns or only the ones you choose, such as a contact's email address."
lang: en
---

[Français](../fr/outils/handle-duplicates-supprimer-doublons-csv.md)

# Remove duplicate rows from a CSV file, or mark them

`handle_duplicates` finds the duplicate rows in a CSV file, then removes them, shows them separately or marks them. The comparison covers all columns or only some, such as the email. For example, in a file of 5 sales where Durand's sale appears twice, it keeps 4 rows.

`handle_duplicates` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `handle_duplicates`?

- Remove duplicates from a contact list by email address before a mailing.
- Spot an invoice or sale entered twice, without deleting anything.
- Keep the latest version of each customer when updates are added at the end of the file.

## How do you run `handle_duplicates` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset remove the duplicate rows from C:/Documents/ventes.csv
/toolset show only the duplicates in C:/Documents/ventes.csv
/toolset keep the last row of each Client in C:/Documents/ventes.csv
```

Or call this tool directly by its name:

```text
/toolset handle_duplicates C:/Documents/ventes.csv semicolon true remove
```

## Which parameters does `handle_duplicates` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | The separator between cells, kept in the result. `auto` looks for it in the file. |
| `has_header` | `true` or `false` | Yes | `true` if the first row contains the column names. With `false`, the columns are referred to as `col_1`, `col_2`, etc. |
| `mode` | `remove`, `only_duplicates`, `mark` | Yes | `remove` keeps one row per group, `only_duplicates` returns every row that has a copy, `mark` keeps everything and adds two columns. |
| `columns` | list: text | No | The columns to compare, by their exact name. Default: all columns. |
| `keep` | `first`, `last` | No | The row kept in each group: `first` (the first) or `last` (the last). Only with `remove`. Default: `first`. |
| `case_sensitive` | `true` or `false` | No | `false` so that "Durand" and "DURAND" are equal. Default: `true`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `handle_duplicates`

You ask: "Remove the duplicate rows from C:/Documents/ventes.csv."

Parameters sent:

```json
{
  "path": "C:/Documents/ventes.csv",
  "delimiter": "semicolon",
  "has_header": true,
  "mode": "remove"
}
```

Answer of the tool:

```json
{
  "operation": "handle_duplicates",
  "result": {
    "rows_in": 5,
    "rows_out": 4,
    "rows_removed": 1,
    "groups_of_duplicates": 1,
    "rows_that_have_a_copy": 2,
    "extra_copies": 1
  },
  "assumptions": [
    "Rows are duplicates when all columns are the same. Capitals count; accents and spaces count.",
    "The first row of each group is kept.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Client;Ville;Montant;Date\nDurand;Lyon;1200,50;2026-12-03\nLefèvre;Orléans;80,00;2026-12-10\nMartin;Nîmes;450,25;2026-12-01\nPetit;Paris;2300,10;2026-12-15"
}
```

The sale by Durand on 3 December was there twice. The tool keeps the first and returns 4 rows out of 5.

## Good to know

- The comparison is exact: "Lefèvre" and "Lefevre" are not duplicates, nor are two names that differ by a space. Remove extra spaces first with `clean_cells`.
- If you compare a single column, the other data in the removed rows is lost from the result, even if it was different.
- The original file is not changed. To keep the result, give the path of a new file, to import as UTF-8 into Excel.

## Frequently asked questions

### How do I remove duplicates based on a single column?

Name that column in your request, for example "remove the duplicates based on the E-mail column". The tool keeps one whole row for each value in that column.

### How can I see duplicates without deleting anything?

Ask for them to be marked. The `mark` mode adds the column `_is_duplicate`, which is `false` for the first row of a group and `true` for the others, and the column `_occurrences`, which gives the number of repeats.

## Related tools

- [Clean a CSV file: extra spaces, empty rows, N/A values](clean-cells-remove-extra-spaces-empty-rows.md): `clean_cells`
- [Sort and filter CSV rows by column and condition](sort-filter-order-rows-by-condition-csv.md): `sort_filter`
- [Find duplicate files in folders, even with different names](find-duplicate-files-identical-content-folder-scan.md): `find_duplicate_files`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
