---
title: "Generate TypeScript interfaces from JSON"
description: "Creates the TypeScript interfaces or types of a sample JSON document. Nested objects, lists, optional fields and null values are all handled."
lang: en
---

[Français](../fr/outils/infer-typescript-generer-interfaces-types.md)

# Generate TypeScript interfaces from JSON

`infer_typescript` writes the TypeScript types that match a sample JSON document. Each nested object gets its own interface. For example, `{"id":1,"tags":["dev"]}` gives an interface with `id: number` and `tags: string[]`. In a list of objects, a field missing from some items becomes optional, with a `?`.

`infer_typescript` is a tool of [Toolset](../toolset.md), in the [JSON](../toolset.md#json) family. It runs on your computer, in Claude Code.

## When should you use `infer_typescript`?

- Type the response of an API whose documentation gives no types.
- Start a TypeScript project from an existing data file.
- See the structure of an unknown JSON document in a short form.

## How do you run `infer_typescript` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset create the TypeScript interfaces of C:/Documents/commandes.json
/toolset generate a TypeScript type named Produit from C:/Documents/produit-ancien.json
```

Or call this tool directly by its name:

```text
/toolset infer_typescript C:/Documents/commandes.json Commandes
```

## Which parameters does `infer_typescript` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `root_name` | text | No | The name of the main type, with no spaces or dashes. Nested types derive from it. Default: `Root`. |
| `declaration_style` | `interface`, `type` | No | `interface` or `type`, depending on your project's habits. Default: `interface`. |
| `optional_nullables` | `true` or `false` | No | `true` to also add a `?` to fields that can be `null`. Default: `false`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `infer_typescript`

You ask: "Create the TypeScript interfaces of C:/Documents/commandes.json, with Commandes as the main name."

Parameters sent:

```json
{
  "path": "C:/Documents/commandes.json",
  "root_name": "Commandes"
}
```

Answer of the tool:

```json
{
  "operation": "infer_typescript",
  "assumptions": [
    "The types come from this one sample; other data may have other fields or types."
  ],
  "untrusted_content": "export interface CommandesItemClient {\n  nom: string;\n  ville: string;\n}\n\nexport interface CommandesItem {\n  id: number;\n  client: CommandesItemClient;\n  articles: string[];\n  total: number;\n}\n\nexport type Commandes = CommandesItem[];"
}
```

The tool creates one interface for an item in the list, another for its client, and the type `Commandes` for the whole list.

## Good to know

- The types come from this example only. An optional field missing from the example does not appear: give a varied sample.
- A date stays a `string`, because JSON has no date type. An empty list gives `unknown[]`.
- A field that is always `null` in the example gets the type `null`, to be completed by hand.

## Frequently asked questions

### Should I choose interface or type in TypeScript?

To describe a simple object, both work. `interface` can be extended by several declarations; `type` also lets you name unions. Follow your project's convention.

### Do TypeScript types check the data received from an API?

No. They disappear at compilation and check nothing at run time. To check real data, create a schema with `infer_schema`, then use `validate_schema`.

## Related tools

- [Generate a JSON Schema from an example](infer-schema-generate-from-sample-data.md): `infer_schema`
- [Validate JSON data against a JSON Schema](validate-schema-check-data-json-rules.md): `validate_schema`
- [Format or minify JSON and sort its keys](format-json-indent-minify-sort-keys.md): `format_json`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
