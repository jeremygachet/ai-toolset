---
title: "Find repeated phrases and expressions in a document"
description: "Find runs of 2 to 10 words that recur in a text: stock phrases, passages pasted twice by mistake, or wording to vary."
lang: en
---

[Français](../fr/outils/find-repeated-phrases-detecter-expressions-redondantes.md)

# Find repeated phrases and expressions in a document

`find_repeated_phrases` looks for runs of words that appear several times in a text, from 2 to 10 words long. In "Notre équipe vous accompagne. Notre équipe vous répond." (French, "Our team supports you. Our team answers you."), it finds the phrase "notre équipe vous", which appears twice. It helps you see repeated wording you might not notice.

`find_repeated_phrases` is a tool of [Toolset](../toolset.md), in the [Counting and analysing text](../toolset.md#counting-and-analysing-text) family. It runs on your computer, in Claude Code.

## When should you use `find_repeated_phrases`?

- Find a passage copied twice in a report or a proposal.
- Vary the openings of sentences on a sales page.
- Pick out the stock phrases in a series of replies or reviews.

## How do you run `find_repeated_phrases` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset which phrases repeat in C:/Documents/compte-rendu.txt?
/toolset look for runs of 5 words or more repeated in C:/Documents/compte-rendu.txt
```

Or call this tool directly by its name:

```text
/toolset find_repeated_phrases C:/Documents/compte-rendu.txt
```

## Which parameters does `find_repeated_phrases` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `min_words` | whole number | No | The minimum length of the phrase, from 2 to 8 words. Default: 2. |
| `max_words` | whole number | No | The maximum length, up to 10 words and never below `min_words`. Default: 4, or `min_words` if that is larger. |
| `min_count` | whole number | No | The minimum number of occurrences, from 2. Default: 2. |
| `case_sensitive` | `true` or `false` | No | `true` to tell upper and lower case apart. Default: `false`. |
| `cross_sentence` | `true` or `false` | No | `true` to allow a phrase that runs across two sentences or two lines. Default: `false`. |
| `cursor` | whole number | No | The position to resume a long list from: the `next_cursor` value of the previous answer. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `find_repeated_phrases`

You ask: "Which phrases of 3 words repeat in this French text: Notre équipe vous accompagne. Notre équipe vous répond."

Parameters sent:

```json
{
  "text": "Notre équipe vous accompagne. Notre équipe vous répond.",
  "min_words": 3,
  "max_words": 3
}
```

Answer of the tool:

```json
{
  "operation": "find_repeated_phrases",
  "result": {
    "repeated_phrases": 1,
    "min_words": 3,
    "max_words": 3
  },
  "assumptions": [
    "Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count. Straight and curved apostrophes are taken as the same.",
    "A phrase ends at . ! ? ; : and at a line break. The dot in 3.5 ends it too.",
    "The parts of a longer repeated phrase are listed as well.",
    "Capital letters make no difference."
  ],
  "untrusted_content": {
    "items": [
      {
        "phrase": "notre équipe vous",
        "words": 3,
        "count": 2
      }
    ]
  }
}
```

"Notre équipe vous" (French) appears twice. For example, you could change the start of the second sentence.

## Good to know

- The parts of a long repeated phrase are listed too. Raise `min_words` to shorten the list.
- Only runs of identical words are found, not rewordings.
- An email address is split at the full stop and at the @ sign, so a fragment of an address may appear in the list.
- A very long text may be refused. Cut it down, or narrow the gap between `min_words` and `max_words`.

## Frequently asked questions

### How do I find a paragraph copied twice in a document?

Look for long runs, for example of 8 to 10 words. A whole sentence copied twice shows up as several almost identical runs. Then find the passage in your document using one of them.

### Does this tool detect plagiarism?

No. It compares a text with itself and does not search the internet or other documents. It only shows repetitions within the text.

## Related tools

- [Find repeated words in a text, with counts](find-duplicate-words-repetition-check-style-writing.md): `find_duplicate_words`
- [Analyse a text: frequent words, sentences, vocabulary](analyze-text-vocabulary-readability-frequent-words.md): `analyze_text`
- [Compare two PDFs and find the lines that changed](compare-text-pdf-changed-lines-versions.md): `compare_text`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
