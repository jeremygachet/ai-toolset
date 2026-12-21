---
title: "Clean, sort and merge a CSV in several steps, in one go"
description: "Runs up to 20 CSV steps in a row: clean cells, remove duplicates, fill gaps, sort, merge or split columns. The table is read once and written once."
lang: en
---

[Français](../fr/outils/transform-csv-csv-plusieurs-etapes-en-une-passe.md)

# Clean, sort and merge a CSV in several steps, in one go

`transform_csv` runs several CSV steps on one table, one after the other: clean the cells, remove duplicates, fill or drop missing values, sort and filter, merge or split columns, change the separator or the layout. The file is read once and written once, and each step works on the table that the step before gave.

`transform_csv` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `transform_csv`?

- Prepare an export in one request: remove duplicates, then sort, instead of three separate calls.
- Save the result in a single new file, without the files in between.
- Test a chain of steps on a small text before you run it on a large file.

## How do you run `transform_csv` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset remove duplicates from C:/Documents/ventes.csv then sort by amount descending
/toolset clean C:/Documents/contacts-a-nettoyer.csv, remove empty rows and save to C:/Documents/contacts.csv
/toolset in one pass: remove duplicates, sort by date and split the name column
```

Or call this tool directly by its name:

```text
/toolset transform_csv C:/Documents/ventes.csv semicolon true
```

## Which parameters does `transform_csv` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | What separates the cells of the input: `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space` or `auto`. `auto` finds it, and fails when several fit. It is the delimiter of the whole chain. |
| `has_header` | `true` or `false` | No | `true` if the first row holds the column names. Default: `true`. Steps that name columns need it. |
| `steps` | list: `operation` `clean_cells`, `handle_duplicates`, `fill_or_drop_missing`, `sort_filter`, `merge_columns`, `split_column`, `change_delimiter`, `format_layout` ; `args` (optional) object | Yes | The steps, from 1 to 20, in order. Each step is `{"operation": ..., "args": {...}}`. `operation` is one of `clean_cells`, `handle_duplicates`, `fill_or_drop_missing`, `sort_filter`, `merge_columns`, `split_column`, `change_delimiter` or `format_layout`. `args` holds the fields of that tool, without `delimiter` and `has_header`, which are given once above. For the fields of a step, see the page of its tool. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `transform_csv`

You ask: "Remove the duplicates from C:/Documents/ventes.csv, then sort it by amount, from the highest to the lowest."

Parameters sent:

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

Answer of the tool:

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

## Good to know

- The steps run in order, and each one reads the table that the one before gave. Put a sort after a clean-up, not before.
- If a step fails, nothing is written. The error names the step, such as `Step 2 (sort_filter)`, and says which field to correct.
- The steps `analyze_columns`, `validate_csv`, `csv_to_json` and `json_to_csv` are not part of a chain: they do not give back a table.
- An existing file is never replaced. The saved file is UTF-8 without a byte order mark: import it as UTF-8 in Excel.
- `rows` does not count the header line.

## Frequently asked questions

### What is the difference with running the tools one by one?

The table is read once and written once, so a chain of steps is faster and leaves no file in between. The result is the same as running the same tools in order.

### How many steps can I chain?

From 1 to 20. If you need more, run a second request on the file that the first one saved.

### Which fields does a step take?

The same as its tool, except `delimiter` and `has_header`. For example, `sort_filter` takes `sort_column`, `sort_direction`, `sort_type` and `decimal_separator`. The page of each tool lists them.

## Related tools

- [Remove duplicate rows from a CSV file, or mark them](handle-duplicates-remove-repeated-rows-csv.md): `handle_duplicates`
- [Sort and filter CSV rows by column and condition](sort-filter-order-rows-by-condition-csv.md): `sort_filter`
- [Clean a CSV file: extra spaces, empty rows, N/A values](clean-cells-remove-extra-spaces-empty-rows.md): `clean_cells`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

### Toolset 2, 21 December 2026

- New tool.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
