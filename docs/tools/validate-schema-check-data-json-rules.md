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
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `text_b` | text | One of the two | The second content, if it is short. Give `text_b` or `path_b`, not both. |
| `path_b` | text | One of the two | The full path of the second file, instead of `text_b`. |
| `encoding_b` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the second file, only with `path_b`. Default: `utf-8`. |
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

## Frequently asked questions

### What is the difference between draft-07 and 2020-12?

They are two versions of the JSON Schema standard. In 2020-12, reusable definitions go in `$defs` instead of `definitions`, and fixed-position lists use `prefixItems`. Use the version named in the `$schema` field of your schema.

### Why is an extra field not reported as an error?

Because a schema allows additional fields by default. To forbid them, add `"additionalProperties": false` to the object concerned.

## Related tools

- [Generate a JSON Schema from an example](infer-schema-generate-from-sample-data.md): `infer_schema`
- [Validate JSON and find the syntax error](validate-syntax-json-error-line-column.md): `validate_syntax`
- [Compare two JSON files and see the differences](compare-json-diff-two-files-changes.md): `compare_json`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
