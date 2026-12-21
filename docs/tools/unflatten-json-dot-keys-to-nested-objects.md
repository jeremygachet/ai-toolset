---
title: "Rebuild nested JSON from dot-separated keys"
description: "Turns flat keys such as client.nom and articles.0 into nested objects and lists. It is the reverse of flattening a JSON document."
lang: en
---

[Français](../fr/outils/unflatten-json-reconstruire-json-imbrique.md)

# Rebuild nested JSON from dot-separated keys

`unflatten_json` rebuilds multi-level JSON from an object whose keys are paths. For example, `{"client.nom":"Durand"}` becomes `{"client":{"nom":"Durand"}}` again. When the keys are numbered 0, 1, 2 without gaps, they become a list again. It is the reverse of `flatten_json`.

`unflatten_json` is a tool of [Toolset](../toolset.md), in the [JSON](../toolset.md#json) family. It runs on your computer, in Claude Code.

## When should you use `unflatten_json`?

- Recover the structure of a translation file saved with dotted keys.
- Build the body of an API request from a table of fields and values.
- Get back the original document after editing its flattened version.

## How do you run `unflatten_json` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset restore the structure of {"client.nom":"Durand","client.ville":"Lyon"}
/toolset rebuild the nested JSON of {"a/b":1,"a/c":2}, with / as the separator
```

Or call this tool directly by its name:

```text
/toolset unflatten_json {"client.nom":"Durand","client.ville":"Lyon"}
```

## Which parameters does `unflatten_json` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `key_separator` | text | No | The text that separates the levels in the keys. It must be the one used to flatten the document. Default: `.`. |
| `indent` | `2`, `4`, `tab`, `none` | No | The indent of the result's lines: `2`, `4`, `tab` or `none`. Default: `2`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `unflatten_json`

You ask: "Rebuild the nested structure of this JSON:" followed by the dotted keys.

Parameters sent:

```json
{
  "text": "{\"client.nom\":\"Durand\",\"client.adresse.ville\":\"Lyon\",\"articles.0\":\"stylo\",\"articles.1\":\"cahier\"}"
}
```

Answer of the tool:

```json
{
  "operation": "unflatten_json",
  "assumptions": [
    "Number keys from 0 without a gap were read as a list: \"articles\"."
  ],
  "untrusted_content": "{\n  \"client\": {\n    \"nom\": \"Durand\",\n    \"adresse\": {\n      \"ville\": \"Lyon\"\n    }\n  },\n  \"articles\": [\n    \"stylo\",\n    \"cahier\"\n  ]\n}"
}
```

The client gets their name and address back in nested objects. The keys `articles.0` and `articles.1` form a list again.

## Good to know

- Numbered keys that do not start at 0 form an object, not a list: `ventes.2026` gives `{"ventes":{"2026":…}}`, with a warning.
- A list with a gap, such as `a.0` followed by `a.2`, is refused. The tool reports the missing position.
- A key cannot be both a value and a parent: `a` and `a.b` together cause an error.

## Frequently asked questions

### Do you always get the original JSON back after flattening it?

Almost always, if the separator is the same. The exception is an object whose keys were 0, 1, 2 and so on: it comes back as a list. The tool names the lists it creates, so you can check them.

### What if my keys contain a dot that is not a level?

Use another separator for the levels, for example `/`, and say so in your request. The dot then remains an ordinary part of the name.

## Related tools

- [Flatten nested JSON into dot-separated keys](flatten-json-nested-keys-dot-paths.md): `flatten_json`
- [Format or minify JSON and sort its keys](format-json-indent-minify-sort-keys.md): `format_json`
- [Validate JSON and find the syntax error](validate-syntax-json-error-line-column.md): `validate_syntax`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
