---
title: "Generate a JSON Schema from an example"
description: "Creates a JSON Schema draft-07 or 2020-12 from sample data: types, required fields, and email, date, URL or UUID formats."
lang: en
---

[Français](../fr/outils/infer-schema-generer-schema-depuis-exemple.md)

# Generate a JSON Schema from an example

`infer_schema` writes a JSON Schema from a sample JSON document. It notes the type of each field, makes required those that are always present, and recognises the email, URL, UUID and date formats. For example, `{"id":1}` gives an object whose `id` field is a required integer.

`infer_schema` is a tool of [Toolset](../toolset.md), in the [JSON](../toolset.md#json) family. It runs on your computer, in Claude Code.

## When should you use `infer_schema`?

- Get a first version of a schema without writing it by hand.
- Document the format of a file exchanged with a partner.
- Then check new files against a correct example, with `validate_schema`.

## How do you run `infer_schema` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset create a 2020-12 JSON Schema from C:/Documents/commandes.json
/toolset generate a draft-07 schema for {"id":1,"email":"ada@exemple.fr"}
```

Or call this tool directly by its name:

```text
/toolset infer_schema C:/Documents/commandes.json 2020-12
```

## Which parameters does `infer_schema` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `draft` | `draft-07`, `2020-12` | Yes | The JSON Schema version to produce: `2020-12` for a new project, `draft-07` if your software only reads this older version. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `infer_schema`

You ask: "Create a 2020-12 schema from this example:" followed by a customer record.

Parameters sent:

```json
{
  "text": "{\"id\":1,\"email\":\"contact@exemple.fr\",\"inscrit\":\"2026-12-03\"}",
  "draft": "2020-12"
}
```

Answer of the tool:

```json
{
  "operation": "infer_schema",
  "assumptions": [
    "The schema comes from this one sample: a field that is always present is required, and other fields are allowed."
  ],
  "untrusted_content": "{\n  \"$schema\": \"https://json-schema.org/draft/2020-12/schema\",\n  \"type\": \"object\",\n  \"properties\": {\n    \"id\": {\n      \"type\": \"integer\"\n    },\n    \"email\": {\n      \"type\": \"string\",\n      \"format\": \"email\"\n    },\n    \"inscrit\": {\n      \"type\": \"string\",\n      \"format\": \"date\"\n    }\n  },\n  \"required\": [\n    \"id\",\n    \"email\",\n    \"inscrit\"\n  ]\n}"
}
```

The schema describes three required fields: an integer, a text in email format and a text in date format.

## Good to know

- A single example does not show what is optional. Give a list of several items: a field missing from one item will not be required.
- The tool does not guess minimum values, lengths or lists of allowed values. Add them yourself.
- A date in DD/MM/YYYY is described as plain text. The `date` format expects YYYY-MM-DD.
- Additional fields remain allowed in the schema created.

## Frequently asked questions

### What is a JSON Schema for?

To describe the expected shape of JSON data: fields, types and rules. A program can then automatically refuse incorrect data, and a team has a precise description of the format.

### How do I make a field optional in a JSON Schema?

Remove its name from the `required` list of the object. The field stays described in `properties`: if it is present, its type is still checked.

## Related tools

- [Validate JSON data against a JSON Schema](validate-schema-check-data-json-rules.md): `validate_schema`
- [Generate TypeScript interfaces from JSON](infer-typescript-json-to-interfaces-types.md): `infer_typescript`
- [Convert CSV to JSON and keep leading zeros in codes](csv-to-json-table-rows-as-objects-ndjson.md): `csv_to_json`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
