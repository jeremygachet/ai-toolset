---
title: "Count words, characters, lines or paragraphs in text"
description: "Count words, characters with or without spaces, lines, sentences or paragraphs of a pasted text or file, and show the counting rule used."
lang: en
---

[Français](../fr/outils/count-text-compter-mots-caracteres-texte.md)

# Count words, characters, lines or paragraphs in text

`count_text` counts the words, characters, lines, sentences or paragraphs of a pasted text or a file. "Bonjour, l'été arrive." (a French sentence meaning "Hello, summer is coming.") has 3 words and 22 characters, 20 of them without spaces. A program does the count, where a language model often gives an estimate.

`count_text` is a tool of [Toolset](../toolset.md), in the [Counting and analysing text](../toolset.md#counting-and-analysing-text) family. It runs on your computer, in Claude Code.

## When should you use `count_text`?

- Keep within a maximum length: form, summary, announcement or social media post.
- Check the number of characters, spaces included, before handing in an article.
- Find the number of lines and the type of line endings in a file.

## How do you run `count_text` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset how many words are in C:/Documents/compte-rendu.txt?
/toolset count the characters of "Bonjour, l'été arrive."
/toolset how many paragraphs are in C:/Documents/compte-rendu.txt?
```

Or call this tool directly by its name:

```text
/toolset count_text C:/Documents/compte-rendu.txt words
```

## Which parameters does `count_text` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `unit` | `characters`, `words`, `lines`, `sentences`, `paragraphs` | No | What to count: `characters`, `words`, `lines`, `sentences` or `paragraphs`. |
| `units` | list: `characters`, `words`, `lines`, `sentences`, `paragraphs`, `all` | No | Several units from one reading of the text, as a list: `["words", "sentences"]` gives both counts, and `["all"]` gives the five (`characters`, `words`, `lines`, `sentences`, `paragraphs`). Give `units` or `unit`, not both. The result has one entry for each unit. |
| `paragraph_break` | `blank_line`, `newline` | No | Only for paragraphs: `blank_line` if a blank line separates them, `newline` if each line break starts one. Default: `blank_line`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `count_text`

You ask: "How many words are in C:/Documents/compte-rendu.txt?"

Parameters sent:

```json
{
  "path": "C:/Documents/compte-rendu.txt",
  "unit": "words"
}
```

Answer of the tool:

```json
{
  "operation": "count_text",
  "result": {
    "words": 32,
    "different_words": 24,
    "average_length": 5.81
  },
  "assumptions": [
    "Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count. Straight and curved apostrophes are taken as the same."
  ]
}
```

The file contains 32 words, 24 of them different. A word has 5.81 characters on average.

## Good to know

- "porte-monnaie" (French for purse) counts as 2 words, and "l'été" (French for summer) as 1. Microsoft Word may give a different total.
- Line breaks count as characters. `without_spaces` removes spaces, tabs and line breaks.
- The number of sentences is an estimate: the full stop in "M. Dupont" and each line break also end a sentence.

## Frequently asked questions

### Why does Word find a different number of words?

Because the rule for splitting words is different. `count_text` follows the Unicode word-splitting rules, which split hyphenated words and do not count isolated punctuation. If an official limit applies, use the software it requires.

### Are characters counted with or without spaces?

In French publishing and the press, characters are usually counted with spaces included. In that case use the `characters` value. The answer also gives `without_spaces` if the instruction is to count without spaces.

### Does an emoji count as one character?

Yes in `characters`, which counts the symbols a reader sees. Some sites count differently: `utf16_units` and `utf8_bytes` give two other measures, which are larger for emojis.

## Related tools

- [Analyse a text: frequent words, sentences, vocabulary](analyze-text-vocabulary-readability-frequent-words.md): `analyze_text`
- [Reading time and speech length calculator](estimate-reading-time-speech-length-minutes-aloud.md): `estimate_reading_time`
- [Count words in a PDF, total and per page](count-words-pdf-length-characters-per-page.md): `count_words`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

### Toolset 2, 21 December 2026

- New field `units`: several units, or all of them, from one reading of the text.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
