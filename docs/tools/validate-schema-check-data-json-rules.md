---
title: "Validate JSON data against a JSON Schema"
description: "Checks JSON data against a draft-07 or 2020-12 schema: required fields, types, allowed values and formats, with the path of each error."
lang: en
---

[Français](../fr/outils/validate-schema-verifier-donnees-schema.md)

# Validate JSON data against a JSON Schema

`validate_schema` checks that JSON data follows a JSON Schema, in the draft-07 or 2020-12 version. It lists each error with its path and the rule concerned. For example, if the schema requires the field `actif` and the document lacks it, the tool says the data is not valid and names that field.

`validate_schema` is a tool of [Toolset](../toolset.md), in the [JSON](../toolset.md#json) family. It runs on your computer, in Claude Code.

## When should you use `validate_schema`?

- Check a file before sending it to an API that publishes its schema.
- Test a schema you are writing, with one correct example and one wrong one.
- Check configuration files written by several people.

## How do you run `validate_schema` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset validate C:/Documents/produit-nouveau.json with C:/Documents/produit-schema.json
/toolset check {"age":"x"} with the 2020-12 schema {"properties":{"age":{"type":"integer"}}}
```

Or call this tool directly by its name:

```text
/toolset validate_schema C:/Documents/produit-nouveau.json C:/Documents/produit-schema.json
```

## Which parameters does `validate_schema` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | No | The JSON data itself, if it is short. For the data, give exactly one of `text`, `path`, `texts` and `paths`. |
| `path` | text | No | The full path of the file that holds the data, instead of `text`. |
| `texts` | list: text | No | Instead of `text`: from 1 to 100 JSON documents given as text, each checked against the same schema. The schema is compiled once. Each document gets its own answer, in the same order. |
| `paths` | list: text | No | Instead of `path`: from 1 to 100 full paths of JSON files, each checked against the same schema, which is compiled once. A file that cannot be read fails alone and does not stop the others. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the data file or files. Default: `utf-8`. |
| `text_b` | text | No | The schema itself, if it is short. Give `text_b` or `path_b`, not both. |
| `path_b` | text | No | The full path of the file that holds the schema, instead of `text_b`. |
| `encoding_b` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the schema file, only with `path_b`. Default: `utf-8`. |
| `draft` | `draft-07`, `2020-12` | No | The version of JSON Schema. Required if the schema does not name it in `$schema`. If both are given, they must agree. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `validate_schema`

You ask: "Check C:/Documents/produit-nouveau.json against the schema C:/Documents/produit-schema.json."

Parameters sent:

```json
{
  "path": "C:/Documents/produit-nouveau.json",
  "path_b": "C:/Documents/produit-schema.json"
}
```

Answer of the tool:

```json
{
  "operation": "validate_schema",
  "result": {
    "valid": false,
    "errors": 1,
    "draft": "2020-12"
  },
  "untrusted_content": {
    "errors": [
      {
        "path": "(top level)",
        "keyword": "required",
        "message": "must have required property 'actif'"
      }
    ]
  }
}
```

The data has one error: the required field `actif` is missing from the root of the document. The name and the price follow the schema.

## Good to know

- The data comes first, the schema second.
- A schema that points to a web address with `$ref` is refused, because the tool downloads nothing.
- An unknown rule, such as `typ` instead of `type`, stops the check: the tool does not answer "valid" if the schema was not applied in full.
- Formats such as `email` and `date` are really checked, whereas other programs may ignore them.
- With `texts` or `paths`, the answer counts the documents checked, valid, invalid and those that could not be checked, then gives the first errors of each document.

## Frequently asked questions

### What is the difference between draft-07 and 2020-12?

They are two versions of the JSON Schema standard. In 2020-12, reusable definitions go in `$defs` instead of `definitions`, and fixed-position lists use `prefixItems`. Use the version named in the `$schema` field of your schema.

### Why is an extra field not reported as an error?

Because a schema allows additional fields by default. To forbid them, add `"additionalProperties": false` to the object concerned.

## Related tools

- [Generate a JSON Schema from an example](infer-schema-generate-from-sample-data.md): `infer_schema`
- [Validate JSON and find the syntax error](validate-syntax-json-error-line-column.md): `validate_syntax`
- [Compare two JSON files and see the differences](compare-json-diff-two-files-changes.md): `compare_json`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

### Toolset 2, 21 December 2026

- New fields `texts` and `paths`: several documents against the same schema in one call.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
