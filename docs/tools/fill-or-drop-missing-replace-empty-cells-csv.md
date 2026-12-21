---
title: "Fill empty CSV cells with a value, mean or median"
description: "Fills missing values in a CSV with a fixed value, the mean, the median or the neighbouring cell, or removes the incomplete rows."
lang: en
---

[Français](../fr/outils/fill-or-drop-missing-remplir-cellules-vides.md)

# Fill empty CSV cells with a value, mean or median

`fill_or_drop_missing` handles missing values in a CSV file. It fills empty cells with a fixed value, the mean, the median, the most common value or the cell above or below, or it removes the affected rows. For example, between 35.5, an empty cell, 38.5 and 37, the mean gives 37.

`fill_or_drop_missing` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `fill_or_drop_missing`?

- Copy down a region or department that is written only on the first row of each group.
- Complete a series of measurements before a calculation.
- Set aside contacts without an email address before an import.
- Replace blanks with "not provided" or with 0.

## How do you run `fill_or_drop_missing` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset fill the empty hours in C:/Documents/heures-semaine.csv with the mean
/toolset delete the rows with no value in the Heures column of C:/Documents/heures-semaine.csv
/toolset replace the empty cells in C:/Documents/heures-semaine.csv with 0
```

Or call this tool directly by its name:

```text
/toolset fill_or_drop_missing C:/Documents/heures-semaine.csv semicolon fill_mean Heures comma
```

## Which parameters does `fill_or_drop_missing` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | The separator between cells. The first row of the file is always read as the header row. |
| `strategy` | `drop_row`, `fill_value`, `fill_mean`, `fill_median`, `fill_mode`, `fill_from_previous`, `fill_from_next` | Yes | How to treat the gaps: drop the row (`drop_row`), or fill with a value (`fill_value`), the mean (`fill_mean`), the median (`fill_median`), the most common value (`fill_mode`), the cell above (`fill_from_previous`) or below (`fill_from_next`). |
| `columns` | list: text | No | The columns to process. Default: all. For a mean or median, choose number columns only. |
| `fill_value` | text | No | The text to write into the empty cells. Required with the `fill_value` strategy, refused with the others. |
| `missing_markers` | list: text | No | Texts to treat as blanks too, for example `NA` or `n/a`. Default: only empty cells. |
| `decimal_separator` | `point`, `comma` | No | How decimals are written: `comma` for 35,5 or `point` for 35.5. Required with `fill_mean` and `fill_median`. |
| `decimals` | whole number | No | The number of decimal places for the mean or median, from 0 to 10. Default: no limit. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `fill_or_drop_missing`

You ask: "Fill the empty hours in C:/Documents/heures-semaine.csv with the mean."

Parameters sent:

```json
{
  "path": "C:/Documents/heures-semaine.csv",
  "delimiter": "semicolon",
  "strategy": "fill_mean",
  "columns": [
    "Heures"
  ],
  "decimal_separator": "comma"
}
```

Answer of the tool:

```json
{
  "operation": "fill_or_drop_missing",
  "result": {
    "missing_cells_before": 1,
    "missing_cells_after": 0,
    "cells_filled": 1,
    "rows_dropped": 0,
    "blank_lines_dropped": 0
  },
  "assumptions": [
    "The first record was read as the column names.",
    "Only empty cells count as missing, so texts such as NA are kept.",
    "The mean or median is taken from the filled cells of the same column."
  ],
  "untrusted_content": "Semaine;Heures\nS1;35,5\nS2;37\nS3;38,5\nS4;37"
}
```

Week S2 had no value. It receives 37, the mean of 35.5, 38.5 and 37.

## Good to know

- A filled value is an estimate, not a measurement. The tool does not mark it in the file: note which rows were completed.
- For a mean or median, `1 200,50` with a space and `1200 €` are not read as numbers: the tool stops and names the cell.
- With `fill_from_previous`, an empty cell at the very start of the column stays empty, because there is nothing above it.

## Frequently asked questions

### Should I replace missing values with the mean or the median?

The median resists extreme values better, such as one very large amount. The mean suits values spread evenly. In both cases, the real spread of the data is underestimated.

### How do I copy the value from above into empty cells?

Ask to fill the column with the previous value: this is the `fill_from_previous` strategy. It is useful for a table where a group heading is written only once.

### How do I treat "N/A" as empty cells?

State it in your request, for example "treat N/A as empty". The tool counts them, without distinguishing upper and lower case, along with the truly empty cells.

## Related tools

- [Analyse a CSV file: column types, empty cells, mean, median](analyze-columns-csv-statistics-mean-median.md): `analyze_columns`
- [Clean a CSV file: extra spaces, empty rows, N/A values](clean-cells-remove-extra-spaces-empty-rows.md): `clean_cells`
- [Mean, median, standard deviation and quartiles calculator](statistics-mean-median-standard-deviation.md): `statistics`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
