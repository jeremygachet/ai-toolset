---
title: "Extract data from JSON with JSONPath"
description: "Pulls exact values out of JSON with a JSONPath expression: one field, every item in a list, or the items that match a condition."
lang: en
---

[Français](../fr/outils/query-path-extraire-donnees-jsonpath.md)

# Extract data from JSON with JSONPath

`query_path` extracts values from JSON using a JSONPath expression, a path language standardised by RFC 9535. For example, `$[?(@.total > 10)].client.nom` returns the names of the clients whose order exceeds 10. The result is a JSON list, with the number of values found.

`query_path` is a tool of [Toolset](../toolset.md), in the [JSON](../toolset.md#json) family. It runs on your computer, in Claude Code.

## When should you use `query_path`?

- Pull a few fields out of a long API response without reading all of it.
- List every value of the same field, at whatever level it appears.
- Test a JSONPath expression before using it in an automation tool.

## How do you run `query_path` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset list the cities in C:/Documents/commandes.json
/toolset which clients have a total above 10 in C:/Documents/commandes.json?
/toolset apply the JSONPath $[0].articles to C:/Documents/commandes.json
```

Or call this tool directly by its name:

```text
/toolset query_path C:/Documents/commandes.json $..ville
```

## Which parameters does `query_path` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `json_path` | text | No | The JSONPath expression. `$` is the root, `.nom` a field, `[0]` a list item, `[*]` every item, `..nom` a field at every level and `[?(@.prix < 30)]` a filter. Give `json_path` or `json_paths`, not both. |
| `json_paths` | list: text | No | Several JSONPath expressions for the same document, from 1 to 100. The document is read once and each expression gets its own answer, with its `count` and its `matches`. Use it instead of `json_path`. Example: `["$..ville", "$[0].client.nom"]`. |
| `indent` | `2`, `4`, `tab`, `none` | No | How the result is laid out: `2` or `4` spaces, `tab`, or `none` for a single line. Default: `2`. Only with `json_path`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `query_path`

You ask: "Which clients have a total above 10 in C:/Documents/commandes.json?"

Parameters sent:

```json
{
  "path": "C:/Documents/commandes.json",
  "json_path": "$[?(@.total > 10)].client.nom"
}
```

Answer of the tool:

```json
{
  "operation": "query_path",
  "result": {
    "count": 1
  },
  "assumptions": [
    "The path follows RFC 9535: a text never equals a number, and != is also true when the field is missing."
  ],
  "untrusted_content": "[\n  \"Durand\"\n]"
}
```

Only one order exceeds 10: Durand's, at 12.5.

## Good to know

- Text is never equal to a number: the filter `@.total > 10` does not find `"12"` written in quotation marks.
- Functions such as `length()` are not supported.
- Upper and lower case letters and accents count in names. If nothing matches, the answer is an empty list with a warning.
- A JSON document that contains a number too large to keep exactly is refused, so that a rounded value is never returned.
- With `json_paths`, a path that finds nothing or fails does not stop the others: each path has its own answer.

## Frequently asked questions

### What is the difference between one dot and two dots in JSONPath?

`$.ville` looks for the city field at the root only. `$..ville` looks for it at every level of the document.

### How do I write a field name that contains a space in JSONPath?

Put it in square brackets and single quotes: `$['prix total']`. This form also suits names that contain a dot.

### How do I filter on two conditions in JSONPath?

Join them with `&&` (and) or `||` (or) inside the filter. For example, `$[?(@.client.nom == 'Durand' && @.total > 10)].id` gives the IDs of Durand's orders over 10.

## Related tools

- [Flatten nested JSON into dot-separated keys](flatten-json-nested-keys-dot-paths.md): `flatten_json`
- [Convert nested JSON to a CSV file for Excel](json-to-csv-api-data-spreadsheet-excel.md): `json_to_csv`
- [Sort and filter CSV rows by column and condition](sort-filter-order-rows-by-condition-csv.md): `sort_filter`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

### Toolset 2, 21 December 2026

- New field `json_paths`: several paths in the same document, which is read once.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
