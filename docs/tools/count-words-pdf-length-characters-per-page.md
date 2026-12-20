---
title: "Count words in a PDF, total and per page"
description: "Count the words and characters in a PDF, with or without spaces, and get the word count of each page. Useful for a translation quote."
lang: en
---

[Français](../fr/outils/count-words-compter-mots-caracteres.md)

# Count words in a PDF, total and per page

`count_words` counts the words and characters in all the text of a PDF, including headers and footers. It gives the total, the characters with and without spaces, and the words on each page. A short 6-page contract may thus contain 47 words and 235 characters.

`count_words` is a tool of [Toolset](../toolset.md), in the [Reading a PDF](../toolset.md#reading-a-pdf) family. It runs on your computer, in Claude Code.

## When should you use `count_words`?

- Prepare a translation or proofreading quote by the word.
- Check that a file meets a word or character limit.
- Spot the almost empty pages of a long document.

## How do you run `count_words` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset how many words are in C:/Documents/contrat.pdf?
/toolset count the characters without spaces in C:/Documents/rapport.pdf
```

Or call this tool directly by its name:

```text
/toolset count_words C:/Documents/contrat.pdf
```

## Which parameters does `count_words` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the PDF. The whole document is counted. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `count_words`

You ask: "How many words are in this contract?"

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "count_words",
  "result": {
    "page_count": 6,
    "words": 47,
    "characters": 235,
    "characters_without_spaces": 194,
    "words_by_page": [
      8,
      8,
      11,
      10,
      6,
      4
    ]
  },
  "assumptions": [
    "All text counts, also headers, footers and page numbers. A word is what stands between two spaces, so a \"?\" or \"»\" after a space is one, and \"1 234,50\" is two. Characters include spaces and line breaks."
  ]
}
```

The contract has 47 words. `words_by_page` gives the count for each page in order: 8 on the first, 4 on the last.

## Good to know

- A word is whatever sits between two spaces: "1 234,50" (a French-style number) counts as two words, and a question mark preceded by a space counts as one.
- The characters counted include spaces and line breaks. The result may therefore differ a little from a word processor's count.
- A scanned page counts as zero words, as it has no text. A warning gives its number.

## Frequently asked questions

### Why is the word count not the same as in Word?

Because the counting rules differ. `count_words` takes all the text on the pages, including headers, footers and page numbers, and splits words at spaces.

### Can I count the words of a few pages only?

Yes: read the detail for each page in `words_by_page` and add up the pages you want. This detail is given for documents of 2 to 1,000 pages.

## Related tools

- [Extract text from a PDF, all pages or page by page](extract-text-read-pdf-pages.md): `extract_text`
- [Count words, characters, lines or paragraphs in text](count-text-characters-words-sentences-lines.md): `count_text`
- [Reading time and speech length calculator](estimate-reading-time-speech-length-minutes-aloud.md): `estimate_reading_time`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
