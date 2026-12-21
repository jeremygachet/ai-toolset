---
title: "Add or remove CSV quotes, or show a CSV as an aligned table"
description: "Rewrites a CSV with quotes on every cell or only where needed, or as an aligned text table that is easy to read in a message or terminal."
lang: en
---

[Français](../fr/outils/format-layout-guillemets-tableau-aligne.md)

# Add or remove CSV quotes, or show a CSV as an aligned table

`format_layout` changes how a CSV file is presented without changing its values. It has three modes: quotes around every cell, quotes only where they are needed, or a text table with aligned columns. For example, the row `Durand;Lyon` becomes `"Durand";"Lyon"` in the `quote_all` mode.

`format_layout` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `format_layout`?

- Supply a file to software that requires quotes around each cell.
- Lighten a CSV where everything is in quotes for no reason.
- Read or paste a small table into a message, a ticket or documentation.

## How do you run `format_layout` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset show C:/Documents/ventes.csv as an aligned table
/toolset put quotes around every cell of C:/Documents/ventes.csv
/toolset remove the unnecessary quotes from C:/Documents/export-virgules.csv
```

Or call this tool directly by its name:

```text
/toolset format_layout C:/Documents/ventes.csv semicolon true aligned_text
```

## Which parameters does `format_layout` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | The separator of the file. It is kept in the `minimal` and `quote_all` modes. |
| `has_header` | `true` or `false` | Yes | `true` if the first row contains the column names. |
| `mode` | `minimal`, `quote_all`, `aligned_text` | Yes | `quote_all` puts every cell in quotes, `minimal` keeps only the quotes that are needed, `aligned_text` produces a table to read. |
| `padding` | whole number | No | The number of spaces after each column, from 1 to 6, only with `aligned_text`. Default: 2. |
| `line_ending` | `lf`, `crlf` | No | The line ending: `lf` (Linux, macOS) or `crlf` (Windows). Default: `lf`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `format_layout`

You ask: "Show C:/Documents/ventes.csv as an aligned table."

Parameters sent:

```json
{
  "path": "C:/Documents/ventes.csv",
  "delimiter": "semicolon",
  "has_header": true,
  "mode": "aligned_text"
}
```

Answer of the tool:

```json
{
  "operation": "format_layout",
  "result": {
    "rows": 5,
    "columns": 4
  },
  "assumptions": [
    "This table is for reading; it is not a CSV file."
  ],
  "untrusted_content": "Client    | Ville     | Montant   | Date\n----------+-----------+-----------+-----------\nDurand    | Lyon      | 1200,50   | 2026-12-03\nLefèvre   | Orléans   | 80,00     | 2026-12-10\nDurand    | Lyon      | 1200,50   | 2026-12-03\nMartin    | Nîmes     | 450,25    | 2026-12-01\nPetit     | Paris     | 2300,10   | 2026-12-15"
}
```

The 5 sales appear in a text table, with a line under the headers and aligned columns. In the raw response, `\n` marks each line break.

## Good to know

- The result of `aligned_text` mode is no longer a CSV: keep the original file for the rest of your work.
- An aligned table cannot show a cell that contains a line break. The tool stops and names the column.
- Alignment assumes a fixed-width font, such as the one in a terminal or a code block.

## Frequently asked questions

### When does a CSV file need quotes?

When a cell contains the separator, a quote or a line break. A quote inside a cell is then written twice. In other cases they are optional.

### Do quotes stop Excel removing the zeros at the start of a code?

No. Excel still reads 01000 as the number 1000 when it opens the file. You need to import the file and choose the Text type for that column.

## Related tools

- [Convert a comma CSV to semicolons, or to a TSV file](change-delimiter-convert-comma-semicolon-tsv.md): `change_delimiter`
- [Clean a CSV file: extra spaces, empty rows, N/A values](clean-cells-remove-extra-spaces-empty-rows.md): `clean_cells`
- [Format or minify JSON and sort its keys](format-json-indent-minify-sort-keys.md): `format_json`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
