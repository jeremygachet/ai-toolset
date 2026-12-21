---
title: "Convert a comma CSV to semicolons, or to a TSV file"
description: "Changes the separator of a CSV file: comma, semicolon, tab or vertical bar. Cells that contain the separator stay intact."
lang: en
---

[Français](../fr/outils/change-delimiter-convertir-virgule-point-virgule-tsv.md)

# Convert a comma CSV to semicolons, or to a TSV file

`change_delimiter` replaces the separator of a CSV file, for example the comma with the semicolon that Excel expects in France, or with a tab to make a TSV. It reads the table properly instead of replacing characters: the cell "Livré; payé" gets quotes and is not split in two.

`change_delimiter` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `change_delimiter`?

- Open in French Excel an export made in the US whose data all lands in the first column.
- Produce a TSV file, or a file with vertical bars, for software that requires it.
- Convert a semicolon file back to the comma format expected by an online service.

## How do you run `change_delimiter` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset convert C:/Documents/export-virgules.csv to a CSV with semicolons
/toolset turn C:/Documents/ventes.csv into a TSV in C:/Documents/ventes.tsv
/toolset change C:/Documents/ventes.csv from semicolons to commas
```

Or call this tool directly by its name:

```text
/toolset change_delimiter C:/Documents/export-virgules.csv comma semicolon true
```

## Which parameters does `change_delimiter` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | The current separator of the file. `auto` looks for comma, semicolon, tab or vertical bar. |
| `to_delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space` | Yes | The separator you want: `semicolon` for Excel in France, `tab` for a TSV, `pipe` for the vertical bar. |
| `has_header` | `true` or `false` | Yes | `true` if the first row contains the column names. Empty or repeated names are then renamed, and the tool reports it. |
| `quote_all` | `true` or `false` | No | `true` to put every cell in quotes. Default: `false`, only the cells that need them get them. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `change_delimiter`

You ask: "Convert C:/Documents/export-virgules.csv to a CSV with semicolons."

Parameters sent:

```json
{
  "path": "C:/Documents/export-virgules.csv",
  "delimiter": "comma",
  "to_delimiter": "semicolon",
  "has_header": true
}
```

Answer of the tool:

```json
{
  "operation": "change_delimiter",
  "result": {
    "rows": 2,
    "columns": 3,
    "blank_rows_dropped": 0
  },
  "assumptions": [
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Client;Ville;Commentaire\nDurand;Lyon;\"Livré; payé\"\nLefèvre;Orléans;À relancer"
}
```

The 2 rows and 3 columns are kept. The comment "Livré; payé" is in quotes, because it contains the new separator.

## Good to know

- Only the separator between cells changes. Numbers keep their comma or point as decimal separator.
- The saved file is in UTF-8 without a byte order mark. In Excel, import it as UTF-8 instead of opening it with a double-click, otherwise accents may be wrong.
- An old Windows export may be encoded in `windows-1252`: you must then state it in `encoding`.
- Empty rows are removed, and the tool reports how many.

## Frequently asked questions

### Why does Excel put my whole CSV file in one column?

Because the file's separator is not the one Excel expects. With French regional settings on Windows, Excel expects the semicolon, while many exports use the comma. Change the separator, or choose it during the import.

### What is the difference between CSV and TSV?

A TSV separates cells with tabs, a CSV with commas or semicolons. TSV is handy when the texts contain many commas.

### Can I replace commas with semicolons using Find and Replace?

Not safely: commas inside a text or in a decimal number change too. You need a tool that reads the quotes in the CSV.

## Related tools

- [Add or remove CSV quotes, or show a CSV as an aligned table](format-layout-quotes-aligned-text-table.md): `format_layout`
- [Validate a CSV file and find malformed rows](validate-csv-check-file-errors-malformed-rows.md): `validate_csv`
- [Convert CSV to JSON and keep leading zeros in codes](csv-to-json-table-rows-as-objects-ndjson.md): `csv_to_json`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
