---
title: "Convert CSV to JSON and keep leading zeros in codes"
description: "Converts a CSV file to JSON: a list of objects, simple lists, a keyed object or NDJSON. Postcodes and references keep their leading zeros."
lang: en
---

[Français](../fr/outils/csv-to-json-convertir-tableau-objets.md)

# Convert CSV to JSON and keep leading zeros in codes

`csv_to_json` converts a CSV file to JSON. Each row becomes an object whose keys are the column headers: `Ville;CP` and `Bourg-en-Bresse;01000` give `{"Ville":"Bourg-en-Bresse","CP":"01000"}`. By default, all values stay as text, which protects postcodes and references. Three other layouts are possible, including NDJSON.

`csv_to_json` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `csv_to_json`?

- Send the data of an Excel table saved as CSV to an API.
- Create a data file for a website or an application.
- Produce NDJSON, one object per line, for a bulk import.

## How do you run `csv_to_json` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset convert C:/Documents/ventes.csv to JSON
/toolset convert C:/Documents/ventes.csv to NDJSON in C:/Documents/ventes.ndjson
/toolset convert C:/Documents/export-virgules.csv to JSON with Client as the key
```

Or call this tool directly by its name:

```text
/toolset csv_to_json C:/Documents/ventes.csv semicolon true
```

## Which parameters does `csv_to_json` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | The separator between cells. `auto` looks for comma, semicolon, tab or vertical bar. |
| `has_header` | `true` or `false` | Yes | `true` if the first row contains the column names, which become the keys. With `false`, the keys are `col_1`, `col_2`, etc. |
| `layout` | `array_of_objects`, `rows`, `keyed_object`, `ndjson` | No | The shape of the result: `array_of_objects` (list of objects), `rows` (list of lists, headers first), `keyed_object` (one object per key) or `ndjson` (one object per line). Default: `array_of_objects`. |
| `key_column` | text | No | The column whose values serve as keys. Required with `keyed_object`, refused otherwise. Its values must all be different. |
| `parse_types` | `true` or `false` | No | `true` to convert numbers with a decimal point, `true`, `false` and `null` into JSON values. Default: `false`, everything stays text. |
| `indent` | `2`, `4`, `tab`, `none` | No | The indentation of lines: `2` or `4` spaces, `tab` for a tab, `none` to write everything on one line. Default: `2`. Refused with `ndjson`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `csv_to_json`

You ask: "Convert this table to JSON:" followed by two towns and their postcodes.

Parameters sent:

```json
{
  "text": "Ville;CP\nBourg-en-Bresse;01000\nLyon;69001",
  "delimiter": "semicolon",
  "has_header": true
}
```

Answer of the tool:

```json
{
  "operation": "csv_to_json",
  "result": {
    "rows": 2
  },
  "assumptions": [
    "All values stay text, numbers too, so codes keep their leading zeros."
  ],
  "untrusted_content": "[\n  {\n    \"Ville\": \"Bourg-en-Bresse\",\n    \"CP\": \"01000\"\n  },\n  {\n    \"Ville\": \"Lyon\",\n    \"CP\": \"69001\"\n  }\n]"
}
```

You get a list of two objects. The postcode 01000 keeps its zero, because it stays text.

## Good to know

- Even with `parse_types`, a number with a decimal comma such as 1200,50 stays text. A decimal point is needed to get a JSON number.
- An empty cell gives an empty text `""`, not `null`.
- A repeated column header is renamed, for example `E-mail_2`, and the tool reports it.

## Frequently asked questions

### Why are the numbers in quotes in the JSON I get?

Because a CSV does not say whether 01000 is a number or a code. By default, the tool therefore keeps everything as text. Ask for type conversion to get 1200.50 without quotes; codes with a leading zero then stay as text.

### What is the NDJSON format?

It is a file where each line is a complete JSON object, with no brackets around the whole and no commas between lines. A program can read it line by line without loading the whole file.

### Can I convert an Excel file directly to JSON?

Not with this tool: it reads CSV, not XLSX. First save the sheet as "CSV UTF-8" in Excel, then convert that file.

## Related tools

- [Convert nested JSON to a CSV file for Excel](json-to-csv-api-data-spreadsheet-excel.md): `json_to_csv`
- [Format or minify JSON and sort its keys](format-json-indent-minify-sort-keys.md): `format_json`
- [Generate a JSON Schema from an example](infer-schema-generate-from-sample-data.md): `infer_schema`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
