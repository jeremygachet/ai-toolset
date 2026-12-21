---
title: "Flatten nested JSON into dot-separated keys"
description: "Turns multi-level JSON into one flat object, with keys such as client.adresse.ville. Lists are numbered and the separator can be changed."
lang: en
---

[Français](../fr/outils/flatten-json-aplatir-objet-imbrique.md)

# Flatten nested JSON into dot-separated keys

`flatten_json` turns multi-level JSON into a single object whose every key holds the full path to its value. For example, `{"client":{"nom":"Durand"}}` becomes `{"client.nom":"Durand"}`. List items are numbered from 0: `articles.0`, `articles.1`.

`flatten_json` is a tool of [Toolset](../toolset.md), in the [JSON](../toolset.md#json) family. It runs on your computer, in Claude Code.

## When should you use `flatten_json`?

- Prepare translations or settings for a tool that needs keys on one level only.
- See every field in a document and its path at a glance.
- Find a value in deep JSON with a simple text search.

## How do you run `flatten_json` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset flatten C:/Documents/commandes.json
/toolset flatten C:/Documents/commandes.json with / between the key names
```

Or call this tool directly by its name:

```text
/toolset flatten_json C:/Documents/commandes.json
```

## Which parameters does `flatten_json` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `key_separator` | text | No | The text placed between the names in a path. Change it if keys already contain a dot. Default: `.`. |
| `indent` | `2`, `4`, `tab`, `none` | No | The indent of the result's lines: `2`, `4`, `tab` or `none` for a single line. Default: `2`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `flatten_json`

You ask: "Flatten this JSON:" followed by the pasted text.

Parameters sent:

```json
{
  "text": "{\"client\":{\"nom\":\"Durand\",\"adresse\":{\"ville\":\"Lyon\"}},\"articles\":[\"stylo\",\"cahier\"]}"
}
```

Answer of the tool:

```json
{
  "operation": "flatten_json",
  "untrusted_content": "{\n  \"client.nom\": \"Durand\",\n  \"client.adresse.ville\": \"Lyon\",\n  \"articles.0\": \"stylo\",\n  \"articles.1\": \"cahier\"\n}"
}
```

The three levels become four simple keys. The city is under `client.adresse.ville`, and the items carry the numbers 0 and 1.

## Good to know

- If a key that contains other fields already has the separator in its name, the tool stops, because the result would be ambiguous. Then choose another separator, such as `/`.
- Empty objects and lists are kept as they are: `{}` and `[]`.
- The document must be an object or a list, not a single value.

## Frequently asked questions

### What is a flattened JSON used for?

For working with tools that only know a list of keys and values, such as some translation or configuration files. Each value keeps its full path, so the document can be rebuilt.

### Should I flatten JSON before converting it to CSV?

No. `json_to_csv` flattens nested objects itself and creates one row per item. Flattening a whole list first would give a single object, so only one row.

## Related tools

- [Rebuild nested JSON from dot-separated keys](unflatten-json-dot-keys-to-nested-objects.md): `unflatten_json`
- [Extract data from JSON with JSONPath](query-path-extract-values-jsonpath.md): `query_path`
- [Convert nested JSON to a CSV file for Excel](json-to-csv-api-data-spreadsheet-excel.md): `json_to_csv`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
