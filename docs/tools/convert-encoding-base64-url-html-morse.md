---
title: "Encode and decode Base64, URL, HTML, hex or Morse"
description: "Encodes or decodes text in 13 formats: Base64, Base32, URL, HTML entities, hexadecimal, binary, Unicode, Morse, ROT13 and more. Accents are kept."
lang: en
---

[Français](../fr/outils/convert-encoding-encoder-decoder-base64-url-html.md)

# Encode and decode Base64, URL, HTML, hex or Morse

`convert_encoding` encodes or decodes text as Base64, Base32, URL, HTML entities, hexadecimal, binary, octal, ASCII, Unicode, Morse, ROT13 or ROT47. For example, "café & thé" becomes caf%C3%A9%20%26%20th%C3%A9 in a web address. The tool works in UTF-8 and refuses damaged input instead of guessing.

`convert_encoding` is a tool of [Toolset](../toolset.md), in the [Text hashes and encodings](../toolset.md#text-hashes-and-encodings) family. It runs on your computer, in Claude Code.

## When should you use `convert_encoding`?

- Put text with spaces and accents into a link.
- Read a Base64 value found in a file, an email or an API response.
- Display HTML code on a page without it being interpreted.
- Examine the bytes of a text in hexadecimal or binary.

## How do you run `convert_encoding` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset encode "café & thé" for a URL parameter
/toolset decode this Base64: UsOpdW5pb24gw6AgMTRo
/toolset write SOS in Morse
```

Or call this tool directly by its name:

```text
/toolset convert_encoding "café & thé" url encode component
```

## Which parameters does `convert_encoding` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `format` | `base64`, `base32`, `hex`, `binary`, `octal`, `ascii`, `code_points`, `unicode_escapes`, `html_entities`, `url`, `morse`, `rot13`, `rot47` | Yes | The format: `base64`, `base32`, `hex` (hexadecimal), `binary`, `octal`, `ascii`, `code_points` (Unicode numbers such as U+00E9), `unicode_escapes` (sequences such as `\u00E9`), `html_entities`, `url`, `morse`, `rot13` or `rot47`. |
| `direction` | `encode`, `decode` | Yes | `encode` to turn text into the format, `decode` to recover the text. |
| `url_mode` | `component`, `full` | No | For `url`, required when encoding: `component` for a value inside a link, `full` for a whole link. When decoding, `component` by default. |
| `plus_as_space` | `true` or `false` | No | For `url`: `true` if the + sign stands for a space, as in web forms. Default: `false`. |
| `number_base` | `decimal`, `hex`, `octal`, `binary` | No | The base of the numbers. Required for `ascii`. For `code_points`, `hex` (default) or `decimal`. |
| `separator` | `space`, `none`, `colon`, `prefix` | No | For encoding to `hex`: `space` (a space), `none` (nothing), `colon` (a colon) or `prefix` (0x before each byte). For `binary`: `space` or `none`. Default: `space`. |
| `uppercase` | `true` or `false` | No | For encoding to `hex`: `true` for upper-case letters. Default: `false`. |
| `lowercase` | `true` or `false` | No | For encoding to `base32`: `true` for lower-case letters. Default: `false`. |
| `padding` | `true` or `false` | No | For encoding to `base64` or `base32`: `false` to remove the = signs at the end. Default: `true`. |
| `url_safe` | `true` or `false` | No | For encoding to `base64`: `true` to write - and _ instead of + and /. Default: `false`. |
| `html_mode` | `minimal`, `named_and_non_ascii`, `numeric_dec`, `numeric_hex` | No | For encoding to `html_entities`: `minimal` only changes `&`, `<`, `>` and the quotation marks; `named_and_non_ascii` also encodes accented letters; `numeric_dec` and `numeric_hex` write decimal or hexadecimal codes. Default: `named_and_non_ascii`. |
| `escape_style` | `js_es6`, `js_utf16`, `css` | No | For encoding to `unicode_escapes`: `js_es6` or `js_utf16` for JavaScript, `css` for a style sheet. Default: `js_es6`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `convert_encoding`

You ask: "Encode “café & thé” for a URL parameter"

Parameters sent:

```json
{
  "text": "café & thé",
  "format": "url",
  "direction": "encode",
  "url_mode": "component"
}
```

Answer of the tool:

```json
{
  "operation": "convert_encoding",
  "untrusted_content": "caf%C3%A9%20%26%20th%C3%A9"
}
```

The spaces, the & sign and the accented letters become codes. The text can then be placed in a link without breaking it.

## Good to know

- Encoding is not encrypting: anyone who has the encoded text can read it again.
- Decoding expects UTF-8 text. A PDF file or an image in Base64 is refused.
- Morse does not accept accented letters: write ETE instead of ÉTÉ.
- An option that has no effect for the chosen format is refused, so that you never think it was applied.

## Frequently asked questions

### Does Base64 protect a password?

No. Base64 is an encoding, not encryption: anyone can decode it without a key. It is used to pass data through a format that accepts only text, at the cost of a size about a third larger.

### Should I encode the whole URL or only the parameter?

Encode only the parameter value with `component`: the ?, & and = signs become codes. Use `full` for a complete link that is already well built, since these signs keep their role there.

### Why does é become %C3%A9 in a web address?

Because the letter é takes two bytes in UTF-8, C3 and A9. In a URL, each byte that is not a plain character is written with the % sign followed by two hexadecimal digits.

## Related tools

- [Identify any Unicode character, even invisible ones](inspect-unicode-invisible-characters-code-point.md): `inspect_unicode`
- [Convert a number to binary, decimal or hexadecimal](convert-number-base-binary-decimal-hexadecimal-octal.md): `convert_number_base`
- [Escape text for JSON strings: quotes and newlines](escape-string-json-text-quotes-backslashes.md): `escape_string`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
