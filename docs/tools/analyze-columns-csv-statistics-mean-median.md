---
title: "Analyse a CSV file: column types, empty cells, mean, median"
description: "Summarises a CSV file: row count, type of each column, empty cells, duplicate rows, minimum, maximum, mean and median."
lang: en
---

[Français](../fr/outils/analyze-columns-analyser-fichier-csv-statistiques.md)

# Analyse a CSV file: column types, empty cells, mean, median

`analyze_columns` describes a CSV file column by column: data type, filled and empty cells, distinct values and most common values. For number columns, it also gives the minimum, maximum, mean, median and standard deviation. For the amounts 80, 450.25, 1,200.50, 1,200.50 and 2,300.10, it finds a mean of 1,046.27 and a median of 1,200.50.

`analyze_columns` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `analyze_columns`?

- Discover an unknown export before working on it: how many rows, which columns, which data types.
- Spot incomplete columns and duplicate rows in a customer file.
- Get the mean and median of a column of amounts quickly, without opening a spreadsheet.
- See that a column of numbers is read as text because of how its numbers are written.

## How do you run `analyze_columns` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset analyse the columns of C:/Documents/ventes.csv
/toolset give me the mean and median of the amounts in C:/Documents/ventes.csv
/toolset which columns have empty cells in C:/Documents/heures-semaine.csv?
```

Or call this tool directly by its name:

```text
/toolset analyze_columns C:/Documents/ventes.csv semicolon true comma
```

## Which parameters does `analyze_columns` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | The cell separator: comma, semicolon, tab, vertical bar, colon or space. `auto` tries the first four and stops if several fit. |
| `has_header` | `true` or `false` | Yes | `true` if the first row holds the column names. With `false`, the columns are called `col_1`, `col_2`, etc. |
| `decimal_separator` | `point`, `comma` | Yes | How decimals are written in the file: `comma` for 12,5 or `point` for 12.5. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `analyze_columns`

You ask: "Analyse the hours in C:/Documents/heures-semaine.csv."

Parameters sent:

```json
{
  "path": "C:/Documents/heures-semaine.csv",
  "delimiter": "semicolon",
  "has_header": true,
  "decimal_separator": "comma"
}
```

Answer of the tool:

```json
{
  "operation": "analyze_columns",
  "result": {
    "rows": 4,
    "columns": 2,
    "complete_percent": 87.5,
    "empty_cells": 1,
    "extra_copies_of_rows": 0,
    "blank_rows_ignored": 0
  },
  "assumptions": [
    "The standard deviation is that of a sample (n-1).",
    "Codes with a leading zero count as text, and so do dates that are not written like 2025-01-31."
  ],
  "untrusted_content": {
    "columns": [
      {
        "name": "Semaine",
        "type": "text",
        "filled": 4,
        "empty": 0,
        "distinct": 4,
        "shortest": 2,
        "longest": 2
      },
      {
        "name": "Heures",
        "type": "number",
        "filled": 3,
        "empty": 1,
        "distinct": 3,
        "minimum": 35.5,
        "maximum": 38.5,
        "mean": 37,
        "median": 37,
        "sample_standard_deviation": 1.5
      }
    ]
  }
}
```

The file has 4 rows and one empty cell, so 87.5% of its cells are filled. The three known values in the Heures column have a mean and a median of 37.

## Good to know

- An amount written `1 200,50` or `1200 €` is not read as a number: its column is then treated as text and has no mean.
- Only dates written YYYY-MM-DD, with or without a time, are recognised as dates. A column of DD/MM/YYYY dates is treated as text.
- Codes that start with a zero, such as the French postcode 01000, are treated as text. This is intended: they are not quantities.
- The standard deviation is that of a sample (dividing by n - 1).

## Frequently asked questions

### Why is my column of amounts read as text?

At least one cell is not a plain number. Common causes are a space between thousands, a € symbol or a decimal separator other than the one you gave. Write amounts as 1200,50 and run the analysis again.

### Do empty cells count in a column's mean?

No. The mean, median and standard deviation only use the filled cells. The number of empty cells is given separately, in `empty`.

### How can I find the most common values in a CSV column?

Look at `most_common` in the answer. The tool lists up to five values that appear more than once, with how many times each one appears.

## Related tools

- [Validate a CSV file and find malformed rows](validate-csv-check-file-errors-malformed-rows.md): `validate_csv`
- [Fill empty CSV cells with a value, mean or median](fill-or-drop-missing-replace-empty-cells-csv.md): `fill_or_drop_missing`
- [Mean, median, standard deviation and quartiles calculator](statistics-mean-median-standard-deviation.md): `statistics`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
