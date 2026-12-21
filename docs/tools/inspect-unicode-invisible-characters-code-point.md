---
title: "Identify any Unicode character, even invisible ones"
description: "Gives, for each character of a short text, its Unicode number, its UTF-8 bytes and its HTML entity. Useful for spotting a non-breaking space."
lang: en
---

[Français](../fr/outils/inspect-unicode-caracteres-invisibles-code-point.md)

# Identify any Unicode character, even invisible ones

`inspect_unicode` breaks a text of up to 120 characters down one by one: Unicode number, UTF-8 bytes, HTML entity and block. For example, it shows that the space between 5 and € is a non-breaking space, U+00A0, not an ordinary space, U+0020. Invisible characters also appear.

`inspect_unicode` is a tool of [Toolset](../toolset.md), in the [Text hashes and encodings](../toolset.md#text-hashes-and-encodings) family. It runs on your computer, in Claude Code.

## When should you use `inspect_unicode`?

- Understand why two words that look identical are judged different.
- Find the code of a symbol to write it in HTML or in a program.
- See what an emoji or an accented letter is made of.

## How do you run `inspect_unicode` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what is the Unicode code of the € sign?
/toolset break down the characters of "l’été", I suspect a different apostrophe
```

Or call this tool directly by its name:

```text
/toolset inspect_unicode €
```

## Which parameters does `inspect_unicode` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | Yes | The text to examine, from 1 to 120 characters. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `inspect_unicode`

You ask: "Is there a non-breaking space in “5 €”?"

Parameters sent:

```json
{
  "text": "5 €"
}
```

Answer of the tool:

```json
{
  "operation": "inspect_unicode",
  "assumptions": [
    "index starts at 0 and counts code points. One visible character, such as an emoji, can have several.",
    "char is null for a control character. Block names are approximate."
  ],
  "untrusted_content": {
    "characters": [
      {
        "index": 0,
        "char": "5",
        "code_point": "U+0035",
        "utf8_bytes": "35",
        "html_entity": "&#53;",
        "block": "Basic Latin"
      },
      {
        "index": 1,
        "char": " ",
        "code_point": "U+00A0",
        "utf8_bytes": "C2 A0",
        "html_entity": "&#160;",
        "block": "Latin-1 Supplement"
      },
      {
        "index": 2,
        "char": "€",
        "code_point": "U+20AC",
        "utf8_bytes": "E2 82 AC",
        "html_entity": "&#8364;",
        "block": "Currency Symbols"
      }
    ]
  }
}
```

Yes. The second character has the code U+00A0: it is a non-breaking space, which keeps the number and the symbol on the same line.

## Good to know

- The numbering of `index` starts at 0 and counts Unicode elements. A single visible sign may contain several.
- A control character, which has no drawing, is shown as `null`.
- The block name is in English and approximate. The official name of each character is not given.
- For a longer text, `show_whitespace` shows spaces and invisible characters.

## Frequently asked questions

### How can I tell whether a space is non-breaking?

Look at its code: U+00A0 is a non-breaking space, U+202F a narrow non-breaking space, and U+0020 an ordinary space. `inspect_unicode` shows this code for each character.

### Why does an emoji count as several characters?

Because some emojis are assembled. The family made of a man, a woman and a girl contains 5 Unicode elements: three people and two invisible joining characters, U+200D.

### Why can é be written in two ways in Unicode?

The letter é exists as one character, U+00E9, or as two: e followed by an accent, U+0301. They look alike on screen, but a simple comparison judges them different.

## Related tools

- [Show invisible characters, tabs and non-breaking spaces](show-whitespace-invisible-characters-tabs-line-endings.md): `show_whitespace`
- [Encode and decode Base64, URL, HTML, hex or Morse](convert-encoding-base64-url-html-morse.md): `convert_encoding`
- [Count words, characters, lines or paragraphs in text](count-text-characters-words-sentences-lines.md): `count_text`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
