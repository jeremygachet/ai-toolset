---
title: "Find repeated words in a text, with counts"
description: "List the words that recur in a text, with their count and share of the total. Skips short words so you see the real repeats."
lang: en
---

[Français](../fr/outils/find-duplicate-words-reperer-mots-repetes.md)

# Find repeated words in a text, with counts

`find_duplicate_words` lists the words used more than once in a text, from most to least frequent, with their count and percentage. In "Le projet avance bien. Le projet est bien suivi." (French), it finds "projet" and "bien", each twice, if you skip words of fewer than 4 letters.

`find_duplicate_words` is a tool of [Toolset](../toolset.md), in the [Counting and analysing text](../toolset.md#counting-and-analysing-text) family. It runs on your computer, in Claude Code.

## When should you use `find_duplicate_words`?

- Tighten a letter, article or cover letter before sending it.
- Check where a keyword appears on a web page.
- Spot a writing habit in a long document.

## How do you run `find_duplicate_words` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset which words of 4 letters or more repeat in C:/Documents/compte-rendu.txt?
/toolset which words appear at least 3 times in C:/Documents/compte-rendu.txt?
```

Or call this tool directly by its name:

```text
/toolset find_duplicate_words C:/Documents/compte-rendu.txt min_length=4
```

## Which parameters does `find_duplicate_words` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `case_sensitive` | `true` or `false` | No | `true` to tell "Projet" and "projet" apart. Default: `false`. |
| `min_count` | whole number | No | The minimum number of occurrences, from 2. Default: 2. |
| `min_length` | whole number | No | The minimum number of letters in the word. Default: 1. |
| `ignore_english_stop_words` | `true` or `false` | No | `true` to skip short English words such as `the` or `of`. No useful effect on a French text. Default: `false`. |
| `cursor` | whole number | No | The position to resume a long list from: the `next_cursor` value of the previous answer. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `find_duplicate_words`

You ask: "Which words of 4 letters or more repeat in this French text: Le projet avance bien. Le projet est bien suivi."

Parameters sent:

```json
{
  "text": "Le projet avance bien. Le projet est bien suivi.",
  "min_length": 4
}
```

Answer of the tool:

```json
{
  "operation": "find_duplicate_words",
  "result": {
    "total_words": 9,
    "repeated_words": 2
  },
  "assumptions": [
    "Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count. Straight and curved apostrophes are taken as the same.",
    "Words repeated anywhere in the text are counted, not only words that follow each other. percent is the share of all words.",
    "Capital letters make no difference."
  ],
  "untrusted_content": {
    "items": [
      {
        "word": "bien",
        "count": 2,
        "percent": 22.2
      },
      {
        "word": "projet",
        "count": 2,
        "percent": 22.2
      }
    ]
  }
}
```

The French words "Bien" and "projet" each appear twice, each making up 22.2% of the text's 9 words.

## Good to know

- The tool counts repeated words anywhere in the text, not only those that come one after another.
- It compares written forms: "projet" and "projets" (French, project and projects) are two words, just as "été" and "l'été" (French, summer) are.
- It does not judge whether a repetition is a mistake. You choose what to replace.

## Frequently asked questions

### How do I ignore small French words such as "le", "de" or "et"?

Ask only for words of at least 4 letters: Claude sets `min_length` to 4. The `ignore_english_stop_words` option only knows English words.

### How do I calculate the density of a keyword?

Divide the number of times the word appears by the total number of words. This is the `percent` value on each line: a word that appears 2 times in a 9-word text has a density of 22.2%.

## Related tools

- [Find repeated phrases and expressions in a document](find-repeated-phrases-redundant-expressions-copied-passages.md): `find_repeated_phrases`
- [Analyse a text: frequent words, sentences, vocabulary](analyze-text-vocabulary-readability-frequent-words.md): `analyze_text`
- [Count words, characters, lines or paragraphs in text](count-text-characters-words-sentences-lines.md): `count_text`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
