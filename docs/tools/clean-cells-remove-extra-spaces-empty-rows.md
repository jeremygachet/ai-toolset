---
title: "Clean a CSV file: extra spaces, empty rows, N/A values"
description: "Removes extra spaces and empty rows from a CSV file, blanks N/A or null cells, and changes text to upper or lower case if you ask."
lang: en
---

[Français](../fr/outils/clean-cells-nettoyer-espaces-lignes-vides.md)

# Clean a CSV file: extra spaces, empty rows, N/A values

`clean_cells` cleans every cell of a CSV file in one go: spaces at the start and end, repeated spaces, empty rows. On request, it also empties "N/A" or "null" cells and changes the case. For example, a cell containing "Élodie   Martin" with spaces around it becomes "Élodie Martin".

`clean_cells` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `clean_cells`?

- Prepare a contact list typed by hand before an import or a mail merge.
- Remove the invisible spaces that stop two files matching or stop duplicates being found.
- Replace the "n/a", "null" and "-" values in an export with real empty cells.

## How do you run `clean_cells` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset clean the spaces and empty rows of C:/Documents/contacts-a-nettoyer.csv
/toolset clean C:/Documents/contacts-a-nettoyer.csv and empty the n/a cells
/toolset convert the text of C:/Documents/ventes.csv to upper case in C:/Documents/ventes-majuscules.csv
```

Or call this tool directly by its name:

```text
/toolset clean_cells C:/Documents/contacts-a-nettoyer.csv semicolon true
```

## Which parameters does `clean_cells` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | The separator between cells, which stays the same in the result. `auto` looks for it in the file. |
| `has_header` | `true` or `false` | Yes | `true` if the first row contains the column names. Their extra spaces are removed, but their case is not changed. |
| `trim_cells` | `true` or `false` | No | Removes spaces at the start and end of cells. Default: `true`. |
| `collapse_spaces` | `true` or `false` | No | Replaces several spaces or tabs in a row with a single space. Default: `true`. |
| `remove_empty_rows` | `true` or `false` | No | Deletes rows where all the cells are empty. Default: `true`. |
| `normalize_nulls` | `true` or `false` | No | Empties cells that contain only null, na, n/a, nan, none, nil or -, in upper or lower case. Default: `false`. |
| `strip_zero_width` | `true` or `false` | No | Removes invisible zero-width characters. May break some emojis and Persian words. Default: `false`. |
| `text_case` | `none`, `lower`, `upper`, `title` | No | Changes the case of the cells: `lower` (lower case), `upper` (upper case), `title` (capital letter at the start of each word) or `none` (no change). Default: `none`. |
| `quote_all` | `true` or `false` | No | `true` to put every cell in quotes. Default: `false`. |
| `line_ending` | `lf`, `crlf` | No | The line ending of the result: `lf` (Linux, macOS) or `crlf` (Windows). Default: `lf`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `clean_cells`

You ask: "Clean C:/Documents/contacts-a-nettoyer.csv and empty the n/a cells."

Parameters sent:

```json
{
  "path": "C:/Documents/contacts-a-nettoyer.csv",
  "delimiter": "semicolon",
  "has_header": true,
  "normalize_nulls": true
}
```

Answer of the tool:

```json
{
  "operation": "clean_cells",
  "result": {
    "rows_in": 3,
    "rows_out": 2,
    "cells_trimmed": 2,
    "cells_with_spaces_collapsed": 1,
    "empty_rows_removed": 1,
    "cells_emptied": 1
  },
  "assumptions": [
    "Cleaning done: spaces around cells removed; several spaces or tabs made one (non-breaking spaces inside a cell stay); empty rows removed; null, na, n/a, nan, none, nil and - emptied.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Nom;Ville;Téléphone\nÉlodie Martin;Nantes;\nKarim Benali;Lille;01 99 00 12 34"
}
```

Two cells lost the spaces around them, one had repeated spaces, one empty row disappeared and the "n/a" became an empty cell. 2 contacts remain out of 3 rows.

## Good to know

- Non-breaking spaces inside a cell are kept, for example between the thousands in an amount.
- With `title`, the other letters become lower case: SNCF becomes Sncf.
- Cleaning applies to all columns: you cannot choose just one.
- A saved result is in UTF-8 without a byte order mark. In Excel, import it by choosing UTF-8, otherwise the accents will be wrong.

## Frequently asked questions

### How do I remove empty rows from a CSV file?

Run `clean_cells` on the file: it removes them by default. A row that contains only separators, such as `;;`, also counts as empty.

### Why are two identical-looking names not treated as equal?

Often because of an extra space at the end or in the middle of one of the two cells. Clean the file first, then compare or search for duplicates.

## Related tools

- [Remove duplicate rows from a CSV file, or mark them](handle-duplicates-remove-repeated-rows-csv.md): `handle_duplicates`
- [Fill empty CSV cells with a value, mean or median](fill-or-drop-missing-replace-empty-cells-csv.md): `fill_or_drop_missing`
- [Show invisible characters, tabs and non-breaking spaces](show-whitespace-invisible-characters-tabs-line-endings.md): `show_whitespace`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
