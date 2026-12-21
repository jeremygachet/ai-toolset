---
title: "Convert nested JSON to a CSV file for Excel"
description: "Turns JSON, such as an API response, into a CSV table. Nested objects become columns such as client.nom and client.ville."
lang: en
---

[Français](../fr/outils/json-to-csv-convertir-donnees-excel.md)

# Convert nested JSON to a CSV file for Excel

`json_to_csv` converts a list of JSON objects into a CSV table: one row per object, one column per field. Nested objects are flattened, so `{"client":{"nom":"Durand"}}` gives a column `client.nom`. A simple list such as "stylo", "cahier" fits in one cell: `stylo; cahier`.

`json_to_csv` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `json_to_csv`?

- Open the response of an API, or the export of an application, in a spreadsheet.
- Send data to someone who works in Excel.
- Prepare an import file for software that only accepts CSV.

## How do you run `json_to_csv` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset convert C:/Documents/commandes.json to CSV for French-language Excel
/toolset convert C:/Documents/commandes.json to comma-separated CSV in C:/Documents/commandes.csv
```

Or call this tool directly by its name:

```text
/toolset json_to_csv C:/Documents/commandes.json semicolon
```

## Which parameters does `json_to_csv` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `to_delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space` | Yes | The separator of the CSV created. Choose `semicolon` for French-language Excel, `comma` for most online services, `tab` for a TSV. |
| `flatten_nested` | `true` or `false` | No | `true` to give each nested field a column. With `false`, the whole object is written as JSON in one cell. Default: `true`. |
| `key_separator` | text | No | The text placed between the names of a nested field, such as the dot in `client.nom`. Only with `flatten_nested`. Default: `.`. |
| `array_mode` | `join`, `json` | No | How simple lists are written: `join` puts them together with "; " between the items, `json` keeps them as JSON. Only with `flatten_nested`. Default: `join`. |
| `include_header` | `true` or `false` | No | `false` to leave out the row of headers. Default: `true`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `json_to_csv`

You ask: "Convert C:/Documents/commandes.json to CSV for French-language Excel."

Parameters sent:

```json
{
  "path": "C:/Documents/commandes.json",
  "to_delimiter": "semicolon"
}
```

Answer of the tool:

```json
{
  "operation": "json_to_csv",
  "result": {
    "rows": 2,
    "columns": 5
  },
  "assumptions": [
    "Nested fields become columns such as user.name. Lists of simple values are joined with \"; \".",
    "Decimal numbers keep their point; French Excel expects a comma.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "id;client.nom;client.ville;articles;total\n1;Durand;Lyon;\"stylo; cahier\";12.5\n2;Lefèvre;Orléans;classeur;8"
}
```

The 2 orders give 2 rows and 5 columns, including `client.nom` and `client.ville`. The two items of the first order are joined in one cell, in quotes.

## Good to know

- Numbers keep their decimal point (12.5). A French-language Excel expects a comma: set the decimal separator during the import, otherwise these values may be misread.
- A list of objects placed in a field, such as the lines of an invoice, stays as JSON in a single cell. The tool does not create one row per item.
- `null`, a missing field and an empty list all give an empty cell: the difference is lost in the CSV.
- The saved file is in UTF-8 without a byte order mark. Import it as UTF-8 in Excel to keep the accents.

## Frequently asked questions

### How do I open a JSON file in Excel?

Convert it to CSV with the semicolon as separator, then import the result into Excel, choosing the UTF-8 encoding. Nested objects become ordinary columns.

### What happens to JSON whose list sits under a name such as "data"?

The tool finds the list and creates one row per item. It warns that this name does not appear in the CSV, and lists the other fields it left out, such as a total.

## Related tools

- [Convert CSV to JSON and keep leading zeros in codes](csv-to-json-table-rows-as-objects-ndjson.md): `csv_to_json`
- [Flatten nested JSON into dot-separated keys](flatten-json-nested-keys-dot-paths.md): `flatten_json`
- [Extract data from JSON with JSONPath](query-path-extract-values-jsonpath.md): `query_path`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
