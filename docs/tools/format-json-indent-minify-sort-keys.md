---
title: "Format or minify JSON and sort its keys"
description: "Indent JSON to make it easy to read, minify it onto one line, or sort its keys. Values are kept exactly as written, even very large numbers."
lang: en
---

[Français](../fr/outils/format-json-formater-minifier-trier-cles.md)

# Format or minify JSON and sort its keys

`format_json` rewrites JSON with readable indentation, or on a single line to make it shorter. It can also sort keys in ascending or descending order. Values do not change: `2.50` stays `2.50`, and a 20-digit identifier keeps all its digits.

`format_json` is a tool of [Toolset](../toolset.md), in the [JSON](../toolset.md#json) family. It runs on your computer, in Claude Code.

## When should you use `format_json`?

- Make an API response that arrives on a single line easy to read.
- Minify JSON before putting it in a request or an environment variable.
- Sort the keys of two configuration files so you can compare them side by side.

## How do you run `format_json` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset format C:/Documents/produit-ancien.json with 2 spaces
/toolset put C:/Documents/commandes.json on a single line
/toolset sort the keys of C:/Documents/produit-ancien.json alphabetically, with 4 spaces
```

Or call this tool directly by its name:

```text
/toolset format_json C:/Documents/produit-ancien.json 2
```

## Which parameters does `format_json` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `indent` | `2`, `4`, `tab`, `none` | Yes | The indent step for each level: `2` or `4` spaces, `tab` for a tab character, `none` for compact JSON on one line. |
| `sort_keys` | `asc`, `desc` | No | Sorts the keys: `asc` for ascending order, `desc` for descending order. By default, the original order is kept. |
| `sort_depth` | `all`, `top` | No | Only with `sort_keys`: `all` sorts every level, `top` only the first one. Default: `all`. |
| `trailing_newline` | `true` or `false` | No | `true` to end with a line break, as some code projects require. Default: `false`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `format_json`

You ask: "Format C:/Documents/produit-ancien.json with 2 spaces and sort the keys."

Parameters sent:

```json
{
  "path": "C:/Documents/produit-ancien.json",
  "indent": "2",
  "sort_keys": "asc"
}
```

Answer of the tool:

```json
{
  "operation": "format_json",
  "assumptions": [
    "Keys are sorted by character code: capitals come before small letters, and accented letters after z."
  ],
  "untrusted_content": "{\n  \"actif\": true,\n  \"nom\": \"Café\",\n  \"prix\": 12.5,\n  \"stock\": [\n    1,\n    2\n  ]\n}"
}
```

The JSON now spans several lines and its keys follow alphabetical order: actif, nom, prix, stock. In the raw response, `\n` marks each line break.

## Good to know

- The JSON must be valid: the tool does not repair an extra comma, a comment or a repeated key. It stops and gives the line and column.
- Sorting follows character codes: uppercase letters come before lowercase ones, and accented letters come after z.
- Only keys are sorted. The order of items in a list never changes.

## Frequently asked questions

### What is the difference between formatted and minified JSON?

Only the layout changes: minified JSON has no spaces or line breaks between values. Programs read both in exactly the same way. The first is made for reading, the second to take up less space.

### Why do some tools change the end of my large JSON identifiers?

Because they read numbers with limited precision. In JavaScript, integers are no longer all exact above 9,007,199,254,740,991. `format_json` copies each number exactly as it is written.

## Related tools

- [Validate JSON and find the syntax error](validate-syntax-json-error-line-column.md): `validate_syntax`
- [Compare two JSON files and see the differences](compare-json-diff-two-files-changes.md): `compare_json`
- [Add or remove CSV quotes, or show a CSV as an aligned table](format-layout-quotes-aligned-text-table.md): `format_layout`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
