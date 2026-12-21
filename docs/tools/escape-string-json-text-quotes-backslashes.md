---
title: "Escape text for JSON strings: quotes and newlines"
description: "Prepares text to go inside a JSON string. Quotation marks, backslashes, tabs and line breaks are escaped."
lang: en
---

[Français](../fr/outils/escape-string-echapper-texte-guillemets.md)

# Escape text for JSON strings: quotes and newlines

`escape_string` turns ordinary text into a form that can sit inside a JSON string without breaking it. A quotation mark becomes `\"`, a backslash becomes `\\` and a line break becomes `\n`. For example, the path `C:\Temp` is written `C:\\Temp` in JSON.

`escape_string` is a tool of [Toolset](../toolset.md), in the [JSON](../toolset.md#json) family. It runs on your computer, in Claude Code.

## When should you use `escape_string`?

- Put a multi-line message into the body of an API request.
- Write a Windows path in a JSON configuration file.
- Insert HTML, SQL or code into a JSON value.

## How do you run `escape_string` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset escape this text for JSON: He said "yes"
/toolset escape C:/Documents/compte-rendu.txt for JSON, with the quotation marks around it
```

Or call this tool directly by its name:

```text
/toolset escape_string C:/Documents/compte-rendu.txt
```

## Which parameters does `escape_string` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `wrap_quotes` | `true` or `false` | No | `true` to add quotation marks at the start and end, giving a complete JSON value. Default: `false`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `escape_string`

You ask: "Escape this text for JSON, with quotation marks around it:" followed by two lines of text.

Parameters sent:

```json
{
  "text": "Il dit : \"Oui\"\nDossier : C:\\Temp",
  "wrap_quotes": true
}
```

Answer of the tool:

```json
{
  "operation": "escape_string",
  "untrusted_content": "\"Il dit : \\\"Oui\\\"\\nDossier : C:\\\\Temp\""
}
```

The result is a JSON value ready to paste. The raw response is itself in JSON, so the `\` signs appear twice there; Claude shows you the plain text.

## Good to know

- Accents, the € sign and emojis do not change: JSON accepts them as they are in UTF-8.
- Do not escape a text that is already escaped, or every `\` will be doubled.
- A line break at the end of the file is escaped too, and the tool reports it.

## Frequently asked questions

### Which characters must be escaped in a JSON string?

The double quotation mark, the backslash and control characters, such as the tab and the line break. The forward slash `/` and the apostrophe do not need to be escaped.

### How do I write a line break in JSON?

With the two characters `\n` inside the string. A real line break between quotation marks makes the JSON invalid.

## Related tools

- [Decode an escaped JSON string into readable text](unescape-string-decode-escaped-text-unicode.md): `unescape_string`
- [Encode and decode Base64, URL, HTML, hex or Morse](convert-encoding-base64-url-html-morse.md): `convert_encoding`
- [Validate JSON and find the syntax error](validate-syntax-json-error-line-column.md): `validate_syntax`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
