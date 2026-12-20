---
title: "UUID generator for v4 and v7 unique identifiers"
description: "Create up to 500 UUID identifiers at once, random (v4) or sorted by creation date (v7), with or without hyphens, in uppercase or as a URN."
lang: en
---

[Français](../fr/outils/uuid-generer-identifiant-unique-v4-v7.md)

# UUID generator for v4 and v7 unique identifiers

`uuid` creates unique identifiers in UUID format, such as 8cc7ac65-c632-4d54-a92f-d8b1bc68520b. It makes v4 UUIDs, which are entirely random, v7 UUIDs, which sort in the order they were created, and the nil UUID, filled with zeros. You can ask for up to 500 and choose how they are presented.

`uuid` is a tool of [Toolset](../toolset.md), in the [Random draws and identifiers](../toolset.md#random-draws-and-identifiers) family. It runs on your computer, in Claude Code.

## When should you use `uuid`?

- Give a key to database rows or import files.
- Prepare identifiers for tests or API documentation.
- Name a file or resource with no practical risk of duplicates.

## How do you run `uuid` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset create 2 v4 UUIDs
/toolset give me 10 v7 UUIDs for a table
/toolset generate an uppercase UUID
```

Or call this tool directly by its name:

```text
/toolset uuid v4 2
```

## Which parameters does `uuid` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `version` | `v4`, `v7`, `nil` | No | `v4` for a random identifier, `v7` for one that starts with the creation date, `nil` for the UUID filled with zeros. Default: `v4`. |
| `count` | whole number | No | The number of identifiers, from 1 to 500. Default: 1. |
| `format` | `standard`, `uppercase`, `no_hyphens`, `braces`, `urn` | No | The presentation: `standard`, `uppercase`, `no_hyphens`, `braces` (in curly brackets) or `urn` (with `urn:uuid:` in front). Default: `standard`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `uuid`

You ask: "Create 2 v4 UUIDs"

Parameters sent:

```json
{
  "version": "v4",
  "count": 2
}
```

Answer of the tool:

```json
{
  "operation": "uuid",
  "result": {
    "uuids": [
      "8cc7ac65-c632-4d54-a92f-d8b1bc68520b",
      "3ac4c1ed-233a-4ea0-8e3a-5b6263dad00b"
    ]
  }
}
```

Two different identifiers, from a test run. A new call creates others: do not copy these ones.

## Good to know

- A v7 UUID reveals when it was created. Choose v4 if this information must stay hidden.
- A UUID identifies, it does not protect access. Do not use it as a password.
- Versions 1, 3, 5 and 6 are not offered.
- With the `urn` format, 500 identifiers exceed the size of an answer. The tool then says how many to ask for.

## Frequently asked questions

### Should I choose a UUID v4 or v7 for a database?

Choose v7 if the order of creation matters to you: its values increase over time, which often helps indexes. Choose v4 if the identifier should reveal nothing about its date.

### Can two UUIDs be identical?

In theory yes, in practice almost never. A v4 UUID contains 122 random bits, which makes a duplicate extremely unlikely.

## Related tools

- [NanoID generator for short, unique IDs](nanoid-short-unique-ids-url-safe.md): `nanoid`
- [Calculate a SHA-256 or MD5 hash of text](hash-text-sha256-md5-checksum-digest.md): `hash_text`
- [Fake name generator for mockups, demos and test data](random-names-fictional-people-test-data.md): `random_names`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
