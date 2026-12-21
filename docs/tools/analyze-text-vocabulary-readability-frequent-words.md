---
title: "Analyse a text: frequent words, sentences, vocabulary"
description: "Get an overview of a text: most frequent words, sentence length, vocabulary variety and reading time. Flesch scores for English."
lang: en
---

[Français](../fr/outils/analyze-text-statistiques-vocabulaire-lisibilite.md)

# Analyse a text: frequent words, sentences, vocabulary

`analyze_text` gives an overview of a text in one go: number of words, sentences and paragraphs, average sentence length, vocabulary variety, reading time and most frequent words. For "Le chat dort. Le chien dort." (French, "The cat sleeps. The dog sleeps."), it finds 6 words, 4 of them different, so 66.7% distinct words.

`analyze_text` is a tool of [Toolset](../toolset.md), in the [Counting and analysing text](../toolset.md#counting-and-analysing-text) family. It runs on your computer, in Claude Code.

## When should you use `analyze_text`?

- Spot the words that dominate an article, a letter or a web page.
- Compare two versions of a text: sentence length and word variety.
- Measure how readable an English text is with Flesch scores.

## How do you run `analyze_text` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset analyse the French text C:/Documents/compte-rendu.txt
/toolset what are the most frequent words of C:/Documents/compte-rendu.txt, in French?
/toolset give the readability score of this English text: The cat sat. The dog ran.
```

Or call this tool directly by its name:

```text
/toolset analyze_text C:/Documents/compte-rendu.txt fr
```

## Which parameters does `analyze_text` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `language` | text | Yes | The language code of the text, such as `fr` or `en`. Readability scores exist only for English. |
| `reading_wpm` | whole number | No | The silent reading speed, from 40 to 1,000 words per minute. Default: 200. |
| `speaking_wpm` | whole number | No | The speaking speed, from 40 to 600 words per minute. Default: 130. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `analyze_text`

You ask: "Analyse this French text: Le chat dort. Le chien dort."

Parameters sent:

```json
{
  "text": "Le chat dort. Le chien dort.",
  "language": "fr"
}
```

Answer of the tool:

```json
{
  "operation": "analyze_text",
  "result": {
    "characters": 28,
    "words": 6,
    "different_words": 4,
    "lexical_diversity_percent": 66.7,
    "sentences": 2,
    "average_words_per_sentence": 3,
    "paragraphs": 1,
    "lines": 1,
    "reading_time": "2 sec",
    "speaking_time": "3 sec",
    "flesch_reading_ease": null,
    "flesch_kincaid_grade": null
  },
  "assumptions": [
    "Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count. Straight and curved apostrophes are taken as the same.",
    "The lists stop at the 20 most frequent words and 15 most frequent characters. Capital letters make no difference for words.",
    "A blank line ends a paragraph. A line break at the very end does not start another line.",
    "Usual speed used: 200 words per minute to read, 130 to speak."
  ],
  "warnings": [
    "The number of sentences is an estimate: the dot of \"M. Dupont\" and every line break also end one.",
    "The readability scores exist for English only, so they are null."
  ],
  "untrusted_content": {
    "top_words": [
      {
        "word": "dort",
        "count": 2,
        "percent": 33.3
      },
      {
        "word": "le",
        "count": 2,
        "percent": 33.3
      },
      {
        "word": "chat",
        "count": 1,
        "percent": 16.7
      },
      {
        "word": "chien",
        "count": 1,
        "percent": 16.7
      }
    ],
    "top_characters": [
      {
        "character": "e",
        "count": 3,
        "percent": 13
      },
      {
        "character": "t",
        "count": 3,
        "percent": 13
      },
      {
        "character": ".",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "c",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "d",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "h",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "L",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "o",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "r",
        "count": 2,
        "percent": 8.7
      },
      {
        "character": "a",
        "count": 1,
        "percent": 4.3
      },
      {
        "character": "i",
        "count": 1,
        "percent": 4.3
      },
      {
        "character": "n",
        "count": 1,
        "percent": 4.3
      }
    ]
  }
}
```

The text has 2 sentences of 3 words each. "Le" and "dort" each appear twice and make up 33.3% of the words. The readability scores are empty, as the text is in French.

## Good to know

- Flesch scores are `null` for any language other than English.
- The lists stop at the 20 most frequent words and the 15 most frequent characters, small words such as "le" included.
- Upper and lower case are merged for words, but not for characters.
- The number of sentences is an estimate, so the average sentence length is too.

## Frequently asked questions

### How do I measure the readability of a French text?

Not with a score from this tool: the Flesch formulas it uses are designed for English. For a French text, look at `average_words_per_sentence`: shorter sentences are usually easier to read.

### What is lexical diversity?

It is the share of different words in a text. With 4 distinct words out of 6, it is 66.7%. It falls naturally as a text gets longer, so compare only texts of similar length.

## Related tools

- [Count words, characters, lines or paragraphs in text](count-text-characters-words-sentences-lines.md): `count_text`
- [Find repeated words in a text, with counts](find-duplicate-words-repetition-check-style-writing.md): `find_duplicate_words`
- [Reading time and speech length calculator](estimate-reading-time-speech-length-minutes-aloud.md): `estimate_reading_time`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

### Toolset 2, 21 December 2026

- Faster: the words and characters of the text are cut once.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
