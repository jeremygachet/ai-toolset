---
title: "Split a CSV column into several: name, date, reference"
description: "Splits a CSV column into 2 to 12 columns at a space, slash, dash or regular expression, and names each part."
lang: en
---

[Français](../fr/outils/split-column-separer-colonne-csv.md)

# Split a CSV column into several: name, date, reference

`split_column` splits a column of a CSV file into several new columns, wherever a given text appears: a space, a slash, a dash or a regular expression. For example, the date 03/02/2026 split at each "/" gives three columns: Jour 03, Mois 02 and Année 2026.

`split_column` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `split_column`?

- Prepare a chronological sort by splitting the day, month and year of dates written DD/MM/YYYY.
- Split a first name and a surname written in the same cell.
- Extract the parts of a reference such as FR-2026-0042.

## How do you run `split_column` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset split Date into Jour, Mois, Année in C:/Documents/factures-dates-francaises.csv
/toolset split the Facture column of C:/Documents/factures-dates-francaises.csv at the dash, into Type and Numéro
```

Or call this tool directly by its name:

```text
/toolset split_column C:/Documents/factures-dates-francaises.csv semicolon Date / Jour,Mois,Année
```

## Which parameters does `split_column` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | The separator between cells in the file, not to be confused with `split_by`. The first row is always read as the header row. |
| `column` | text | Yes | The exact name of the column to split. |
| `split_by` | text | Yes | The text that separates the parts within the cell, for example a space or `/`. With `use_regex`, it is a regular expression. |
| `use_regex` | `true` or `false` | No | `true` to read `split_by` as a regular expression, for example `[,/]` to split at a comma or a slash. Default: `false`. |
| `new_columns` | list: text | No | The names of the new columns, from 2 to 12. Default: the old name followed by `_1`, `_2`, etc. |
| `max_parts` | whole number | No | The maximum number of parts, from 2 to 12. Default: the number of `new_columns`, or 2 without names. If given with `new_columns`, the two must be equal. |
| `drop_original` | `true` or `false` | No | `true` to remove the original column. Default: `false`. |
| `trim_parts` | `true` or `false` | No | Removes the spaces around each part. Default: `true`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `split_column`

You ask: "Split the Date column of C:/Documents/factures-dates-francaises.csv into Jour, Mois and Année, without keeping the old column."

Parameters sent:

```json
{
  "path": "C:/Documents/factures-dates-francaises.csv",
  "delimiter": "semicolon",
  "column": "Date",
  "split_by": "/",
  "new_columns": [
    "Jour",
    "Mois",
    "Année"
  ],
  "drop_original": true
}
```

Answer of the tool:

```json
{
  "operation": "split_column",
  "result": {
    "rows": 2,
    "columns": 5
  },
  "assumptions": [
    "The first record was read as the column names.",
    "A cell gives at most 3 parts, and the last one keeps the rest of the text. Spaces around the parts are removed.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Facture;Jour;Mois;Année;Montant\nF-101;03;02;2026;450,00\nF-102;15;01;2026;120,50"
}
```

The date 03/02/2026 becomes 03, 02 and 2026 in three columns, in place of the Date column. The zeros are kept.

## Good to know

- The last part keeps all the remaining text. In two parts, "Anne De La Tour" gives "Anne" and "De La Tour".
- The tool always splits from the left. It cannot recognise a surname: "Marie Claire Petit" gives "Marie" and "Claire Petit".
- A cell without the sought text stays whole in the first part, and the other parts are empty.

## Frequently asked questions

### How do I split first name and surname in a CSV file?

Split the column at the space, into two parts named Prénom and Nom. Then check the first names and compound surnames, because the split happens at the first space.

### How do I convert DD/MM/YYYY dates to YYYY-MM-DD in a CSV file?

In two steps: split the date at each "/" into day, month and year, then join year, month and day with a dash using `merge_columns`. Claude can chain the two tools in one request.

### What happens if the separating text is missing from the column?

The whole text stays in the first part, the other parts are empty, and a warning says that no cell has a second part. Then check the character used: a long dash and a short dash are different.

## Related tools

- [Merge CSV columns into one: full name, address, date](merge-columns-join-fields-full-name-date.md): `merge_columns`
- [Sort and filter CSV rows by column and condition](sort-filter-order-rows-by-condition-csv.md): `sort_filter`
- [Clean a CSV file: extra spaces, empty rows, N/A values](clean-cells-remove-extra-spaces-empty-rows.md): `clean_cells`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
