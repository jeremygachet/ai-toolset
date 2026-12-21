---
title: "Decode an escaped JSON string into readable text"
description: "Makes readable a text full of \\n, escaped quotation marks and codes such as \\u00e9, copied from a log, an API or a JSON file."
lang: en
---

[Français](../fr/outils/unescape-string-decoder-chaine-echappee.md)

# Decode an escaped JSON string into readable text

`unescape_string` recovers the normal text of an escaped JSON string. `\n` turns back into line breaks, `\"` into quotation marks, and Unicode codes into letters: `caf\u00e9` gives "café". Quotation marks placed around the text, if there are any, are removed.

`unescape_string` is a tool of [Toolset](../toolset.md), in the [JSON](../toolset.md#json) family. It runs on your computer, in Claude Code.

## When should you use `unescape_string`?

- Read an error message copied from a log, written on one line with `\n`.
- Retrieve a long text stored in a JSON field.
- Understand codes such as `\u00e9` or `\u20ac` in an export.

## How do you run `unescape_string` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset decode this JSON string: Bonjour\nvoici le caf\u00e9
/toolset make this message readable: "Erreur \"disque plein\"\nFichier C:\\Temp\\a.log"
```

Or call this tool directly by its name:

```text
/toolset unescape_string "caf\u00e9 \u00e0 3 \u20ac"
```

## Which parameters does `unescape_string` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `unescape_string`

You ask: "Decode this JSON string:" followed by `Ligne 1\nLigne 2 : \"caf\u00e9\"`

Parameters sent:

```json
{
  "text": "Ligne 1\\nLigne 2 : \\\"caf\\u00e9\\\""
}
```

Answer of the tool:

```json
{
  "operation": "unescape_string",
  "untrusted_content": "Ligne 1\nLigne 2 : \"café\""
}
```

The text has two lines, and the second contains the word "café" in quotation marks. In the blocks above, which are in JSON, every `\` of the original text is written twice.

## Good to know

- The tool decodes a string, not a whole JSON document. To extract a field from a document, use `query_path`.
- An unknown JSON escape sequence, such as `\q`, or an unescaped quotation mark in the middle of the text causes an error that gives its position.
- Only one level is decoded per call. A text escaped twice needs two passes.

## Frequently asked questions

### What does \u00e9 mean in a text?

It is the Unicode code for the letter "é", written with plain characters. Likewise, `\u00e0` is "à" and `\u20ac` is the "€" sign.

### Why do I see double backslashes in a JSON?

Because the backslash announces a special character, so it must be doubled to be read as itself. `C:\\Temp` in JSON stands for the path `C:\Temp`.

## Related tools

- [Escape text for JSON strings: quotes and newlines](escape-string-json-text-quotes-backslashes.md): `escape_string`
- [Encode and decode Base64, URL, HTML, hex or Morse](convert-encoding-base64-url-html-morse.md): `convert_encoding`
- [Identify any Unicode character, even invisible ones](inspect-unicode-invisible-characters-code-point.md): `inspect_unicode`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
