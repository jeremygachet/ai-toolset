---
title: "Compare two JSON files and see the differences"
description: "Lists the fields added, removed or changed between two JSON documents, with their path, old value and new value, ignoring key order."
lang: en
---

[Français](../fr/outils/compare-json-comparer-deux-json-differences.md)

# Compare two JSON files and see the differences

`compare_json` compares two JSON documents and lists the added, removed or changed values, with their exact path. It compares the data, not the text: key order, spaces and writing `1.0` or `1` do not matter. For example, it reports that `$.prix` went from 12.5 to 13.

`compare_json` is a tool of [Toolset](../toolset.md), in the [JSON](../toolset.md#json) family. It runs on your computer, in Claude Code.

## When should you use `compare_json`?

- See what changed between two versions of a configuration file.
- Compare the response of an API before and after an update.
- Check that an export and an import contain the same data.

## How do you run `compare_json` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset compare C:/Documents/produit-ancien.json and C:/Documents/produit-nouveau.json
/toolset are {"a":[1,2]} and {"a":[2,1]} equal if the order of the lists is ignored?
```

Or call this tool directly by its name:

```text
/toolset compare_json C:/Documents/produit-ancien.json C:/Documents/produit-nouveau.json
```

## Which parameters does `compare_json` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `text_b` | text | One of the two | The second content, if it is short. Give `text_b` or `path_b`, not both. |
| `path_b` | text | One of the two | The full path of the second file, instead of `text_b`. |
| `encoding_b` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the second file, only with `path_b`. Default: `utf-8`. |
| `ignore_array_order` | `true` or `false` | No | `true` so that two lists with the same items in a different order are equal. Default: `false`, lists are compared position by position. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `compare_json`

You ask: "What changed between C:/Documents/produit-ancien.json and C:/Documents/produit-nouveau.json?"

Parameters sent:

```json
{
  "path": "C:/Documents/produit-ancien.json",
  "path_b": "C:/Documents/produit-nouveau.json"
}
```

Answer of the tool:

```json
{
  "operation": "compare_json",
  "result": {
    "identical": false,
    "differences": 3,
    "added": 1,
    "removed": 1,
    "changed": 1
  },
  "assumptions": [
    "The order of keys and the way a number is written (1.0 or 1) do not count as differences.",
    "Lists are compared position by position, so one item added at the start changes every later position."
  ],
  "untrusted_content": {
    "differences": [
      {
        "path": "$.actif",
        "change": "removed",
        "old": true
      },
      {
        "path": "$.prix",
        "change": "changed",
        "old": 12.5,
        "new": 13
      },
      {
        "path": "$.stock[2]",
        "change": "added",
        "new": 3
      }
    ]
  }
}
```

There are three differences: the field `actif` has gone, the price goes from 12.5 to 13, and a third value, 3, is added to the `stock` list.

## Good to know

- The first document is the old one, the second the new one. If you swap them, additions become removals.
- An item inserted at the start of a list shifts all the following ones: the tool may then report many changes for a single addition.
- With `ignore_array_order`, the positions shown are those of the sorted lists, not those of your files.

## Frequently asked questions

### Does key order matter when comparing two JSON documents?

No. A JSON object is a set of keys with no order, so `{"a":1,"b":2}` and `{"b":2,"a":1}` are identical. The order of a list does matter by default.

### Is a null field equal to a missing field?

No. If the field is `null` on one side and does not exist on the other, the tool reports it as added or removed.

### Are the number 1 and the text "1" treated as identical?

No. The tool reports a type change (`type_changed`), with both values. This is useful when an API starts returning a number as text.

## Related tools

- [Format or minify JSON and sort its keys](format-json-indent-minify-sort-keys.md): `format_json`
- [Validate JSON data against a JSON Schema](validate-schema-check-data-json-rules.md): `validate_schema`
- [Compare two PDFs and find the lines that changed](compare-text-pdf-changed-lines-versions.md): `compare_text`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
