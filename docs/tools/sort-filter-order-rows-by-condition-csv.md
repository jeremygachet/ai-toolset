---
title: "Sort and filter CSV rows by column and condition"
description: "Keeps the CSV rows that meet a condition, such as contains, equals or greater than, and sorts them by text, number or date, even decimals written with a comma."
lang: en
---

[Français](../fr/outils/sort-filter-trier-filtrer-lignes-csv.md)

# Sort and filter CSV rows by column and condition

`sort_filter` keeps the rows of a CSV file that meet a condition, sorts them by a column, or does both. Conditions apply to text, numbers or empty cells. For example, it extracts sales of at least €450 and ranks them from the largest amount to the smallest.

`sort_filter` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `sort_filter`?

- Extract sales above an amount, or the customers in one town.
- Rank invoices from highest to lowest.
- List the records where a required field is empty.

## How do you run `sort_filter` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset keep the sales over €450 in C:/Documents/ventes.csv
/toolset sort C:/Documents/ventes.csv by Date, from oldest to newest
/toolset show the rows of C:/Documents/ventes.csv where Ville contains Lyon
```

Or call this tool directly by its name:

```text
/toolset sort_filter C:/Documents/ventes.csv semicolon Ville equals Lyon
```

## Which parameters does `sort_filter` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | The separator between cells. The first row of the file is always read as the header row. |
| `filter_column` | text | No | The column the filter tests, by its exact name, including accents and capitals. |
| `filter_operator` | `contains`, `not_contains`, `equals`, `not_equals`, `starts_with`, `ends_with`, `regex`, `gt`, `gte`, `lt`, `lte`, `is_empty`, `not_empty` | No | The condition. Text: contains, does not contain, equals, not equal to, starts with, ends with, regular expression (`regex`). Numbers: `gt` (greater than), `gte` (greater than or equal to), `lt` (less than), `lte` (less than or equal to). Empty cells: `is_empty`, `not_empty`. |
| `filter_value` | text | No | The value sought, written as it is in the file. Not needed with `is_empty` and `not_empty`. |
| `case_sensitive` | `true` or `false` | No | `true` to tell upper and lower case apart in a text filter. Default: `false`. |
| `sort_column` | text | No | The column to sort by. A sort also needs `sort_direction` and `sort_type`. |
| `sort_direction` | `asc`, `desc` | No | `asc` for ascending order, `desc` for descending order. |
| `sort_type` | `text`, `number`, `date` | No | How to compare: `text`, `number` or `date` (only YYYY-MM-DD, with or without a time). |
| `decimal_separator` | `point`, `comma` | No | How decimals are written: `comma` or `point`. Required to compare or sort numbers. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `sort_filter`

You ask: "Keep the sales of at least €450 in C:/Documents/ventes.csv, from the highest to the lowest."

Parameters sent:

```json
{
  "path": "C:/Documents/ventes.csv",
  "delimiter": "semicolon",
  "filter_column": "Montant",
  "filter_operator": "gte",
  "filter_value": "450",
  "sort_column": "Montant",
  "sort_direction": "desc",
  "sort_type": "number",
  "decimal_separator": "comma"
}
```

Answer of the tool:

```json
{
  "operation": "sort_filter",
  "result": {
    "rows_in": 5,
    "rows_out": 4,
    "cells_that_are_not_numbers": 0
  },
  "assumptions": [
    "The first record was read as the column names.",
    "Empty cells never match a number filter.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Client;Ville;Montant;Date\nPetit;Paris;2300,10;2026-12-15\nDurand;Lyon;1200,50;2026-12-03\nDurand;Lyon;1200,50;2026-12-03\nMartin;Nîmes;450,25;2026-12-01"
}
```

4 sales out of 5 reach €450. The one by Petit comes first with €2,300.10, and the one by Lefèvre at €80 is set aside.

## Good to know

- Dates written DD/MM/YYYY cannot be sorted directly. Split them with `split_column`, join the year, month and day with `merge_columns`, then sort the new column.
- `1 200,50` with a space and `1200 €` are not read as numbers. A sort stops at the cell; a filter excludes it and gives the number of cells concerned.
- One filter and one sort per call. For two conditions, Claude runs the tool again on the first result.
- In a text filter, accents count: "Nimes" does not find "Nîmes".

## Frequently asked questions

### Why does sorting dates in DD/MM/YYYY format give the wrong order?

Because a text sort compares the day first: 03/02/2026 comes before 15/01/2026. The YYYY-MM-DD format avoids this, since the year and the month come first.

### How do I sort decimal numbers correctly?

Ask for a numeric sort and say that decimals are written with a comma. A text sort does not respect the order of decimal numbers or of negative numbers.

### Can I filter a CSV without regard to upper and lower case?

Yes, that is the default setting: "lyon" finds "Lyon". For a strict search, ask to respect the case.

## Related tools

- [Split a CSV column into several: name, date, reference](split-column-divide-cell-into-parts-csv.md): `split_column`
- [Remove duplicate rows from a CSV file, or mark them](handle-duplicates-remove-repeated-rows-csv.md): `handle_duplicates`
- [Extract data from JSON with JSONPath](query-path-extract-values-jsonpath.md): `query_path`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
