---
title: "Validate JSON and find the syntax error"
description: "Checks whether JSON is valid and gives the line and column of the first error. It also flags repeated keys, which many programs silently ignore."
lang: en
---

[Français](../fr/outils/validate-syntax-valider-json-trouver-erreur.md)

# Validate JSON and find the syntax error

`validate_syntax` says whether a text is valid JSON. If not, it gives the line and column of the first error, with the passage concerned. For example, `"prix": 12,5` is refused, because JSON writes decimals with a dot: 12.5. If the JSON is valid, it counts the keys and levels, and finds duplicate keys.

`validate_syntax` is a tool of [Toolset](../toolset.md), in the [JSON](../toolset.md#json) family. It runs on your computer, in Claude Code.

## When should you use `validate_syntax`?

- Understand why an application refuses a configuration file.
- Check a JSON file edited by hand before sending it to an API.
- Spot a key written twice, whose value would be lost without any warning.

## How do you run `validate_syntax` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset check that C:/Documents/commandes.json is valid JSON
/toolset where is the error in this JSON: {"nom":"Café","prix":12,5}
/toolset check C:/Documents/produit-ancien.json while accepting comments
```

Or call this tool directly by its name:

```text
/toolset validate_syntax C:/Documents/commandes.json
```

## Which parameters does `validate_syntax` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `allow_comments` | `true` or `false` | No | `true` to accept `//` and `/* */` comments, which some configuration files use. Default: `false`. |
| `allow_trailing_commas` | `true` or `false` | No | `true` to accept a comma after the last item of a list or an object. Default: `false`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `validate_syntax`

You ask: "Where is the error in this JSON?" followed by the pasted text.

Parameters sent:

```json
{
  "text": "{\n  \"nom\": \"Café\",\n  \"prix\": 12,5\n}"
}
```

Answer of the tool:

```json
{
  "operation": "validate_syntax",
  "result": {
    "valid": false,
    "line": 3,
    "column": 14
  },
  "untrusted_content": {
    "error": "Expected double-quoted property name in JSON at position 32 (line 3 column 14)",
    "near": "{\n  \"nom\": \"Café\",\n  \"prix\": 12,5\n}"
  }
}
```

The error is on line 3, column 14, at the 5 after the comma. The price must be written 12.5, with a dot.

## Good to know

- The tool gives the first error only. Fix it, then run the check again.
- The position is where reading fails. The cause can be just before it, such as a missing comma or quotation mark.
- It checks the writing, not the meaning. To check required fields and their types, use `validate_schema`.

## Frequently asked questions

### What are the most common errors in JSON?

A comma after the last item, single quotes instead of double ones, an unquoted key, a comment, and a decimal comma. The standard JSON format rejects all of these.

### Can you put comments in a JSON file?

No, the standard format forbids them. Some software accepts a variant with comments, often called JSONC. With `allow_comments`, the tool checks this type of file.

### Is JSON with the same key twice valid?

Yes for the syntax, but it is risky: most programs keep only the last value. The tool therefore reports that the JSON is valid, and gives the line and column of each repetition.

## Related tools

- [Format or minify JSON and sort its keys](format-json-indent-minify-sort-keys.md): `format_json`
- [Validate JSON data against a JSON Schema](validate-schema-check-data-json-rules.md): `validate_schema`
- [Validate a CSV file and find malformed rows](validate-csv-check-file-errors-malformed-rows.md): `validate_csv`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
