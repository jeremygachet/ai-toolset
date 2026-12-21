---
title: "Validate a CSV file and find malformed rows"
description: "Checks a CSV file's structure before an import: fields per row, unclosed quotes, repeated headers and empty cells."
lang: en
---

[Français](../fr/outils/validate-csv-verifier-fichier-erreurs-lignes.md)

# Validate a CSV file and find malformed rows

`validate_csv` checks the structure of a CSV file and gives the record number of each faulty record. It finds rows with too many or too few fields, unclosed quotes, empty or repeated column headers and, if you ask, empty cells. For example: "Record 3 has 2 field(s) where 3 are expected".

`validate_csv` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `validate_csv`?

- Check a file before importing it into a CRM, a database or accounting software.
- Understand why an import rejects a file or shifts its columns.
- Check that every cell is filled and that the file has the expected number of columns.

## How do you run `validate_csv` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset check that C:/Documents/contacts-a-verifier.csv is well formed
/toolset check that C:/Documents/ventes.csv has exactly 4 columns and no empty cells
```

Or call this tool directly by its name:

```text
/toolset validate_csv C:/Documents/contacts-a-verifier.csv semicolon true
```

## Which parameters does `validate_csv` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | The separator expected in the file. `auto` looks for it, but it is better to give it: a badly damaged file does not always let it be found. |
| `has_header` | `true` or `false` | Yes | `true` if the first record holds the column names, `false` if it already contains data. |
| `require_unique_headers` | `true` or `false` | No | `true` to report two columns with the same name as an error. Default: `true`. Use only with `has_header` set to `true`. |
| `allow_empty_cells` | `true` or `false` | No | `false` to count each empty cell as an error. Default: `true`, they are only counted. |
| `min_columns` | whole number | No | The minimum number of columns expected. Without a value, there is no minimum. |
| `max_columns` | whole number | No | The maximum number of columns expected. Give the same value as `min_columns` to require an exact number. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `validate_csv`

You ask: "Check the file C:/Documents/contacts-a-verifier.csv."

Parameters sent:

```json
{
  "path": "C:/Documents/contacts-a-verifier.csv",
  "delimiter": "semicolon",
  "has_header": true
}
```

Answer of the tool:

```json
{
  "operation": "validate_csv",
  "result": {
    "valid": false,
    "errors": 2,
    "rows": 2,
    "columns": 3,
    "uneven_rows": 1,
    "empty_cells": 0
  },
  "assumptions": [
    "The first record sets how many fields are expected. Records are counted from 1, header included; a cell with line breaks makes them differ from file lines."
  ],
  "untrusted_content": {
    "errors": [
      {
        "record": 1,
        "message": "Duplicate header \"E-mail\" (first seen at column #2)."
      },
      {
        "record": 3,
        "message": "Record 3 has 2 field(s) where 3 are expected."
      }
    ]
  }
}
```

The file has two errors: the column "E-mail" appears twice, and the third record has only 2 fields instead of 3.

## Good to know

- The tool checks the structure, not the content: a wrong email address, or text in a column of amounts, is not an error for it.
- The first record sets the expected number of fields. If it is itself wrong, correct rows are reported in its place.
- Record numbers count the header too. They differ from the line numbers in the file if a cell contains a line break.
- With the wrong separator, the file may look valid with a single column. The tool warns about this.

## Frequently asked questions

### Why does a row in my CSV have too many columns?

Most often, a cell contains the separator without being wrapped in quotes. In a comma-separated file, the cell `Paris, France` must be written `"Paris, France"`.

### Does validate_csv fix the file?

No, it only reports errors. To remove extra spaces and empty rows, use `clean_cells`. For a missing quote or field, correct the row indicated.

## Related tools

- [Clean a CSV file: extra spaces, empty rows, N/A values](clean-cells-remove-extra-spaces-empty-rows.md): `clean_cells`
- [Analyse a CSV file: column types, empty cells, mean, median](analyze-columns-csv-statistics-mean-median.md): `analyze_columns`
- [Convert a comma CSV to semicolons, or to a TSV file](change-delimiter-convert-comma-semicolon-tsv.md): `change_delimiter`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
