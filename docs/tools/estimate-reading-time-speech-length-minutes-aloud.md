---
title: "Reading time and speech length calculator"
description: "Estimate how long a text takes to read silently or say aloud, at 200 and 130 words per minute, or at a speed you choose."
lang: en
---

[Français](../fr/outils/estimate-reading-time-temps-lecture-discours.md)

# Reading time and speech length calculator

`estimate_reading_time` estimates the time needed to read a text silently or to say it aloud. It counts the words, then applies a speed: 200 words per minute for reading and 130 for speaking, unless you give another. A 650-word speech lasts about 5 minutes.

`estimate_reading_time` is a tool of [Toolset](../toolset.md), in the [Counting and analysing text](../toolset.md#counting-and-analysing-text) family. It runs on your computer, in Claude Code.

## When should you use `estimate_reading_time`?

- Adjust the length of a speech, presentation or voice-over.
- Show a reading time at the top of an article.
- Plan the time needed to reread a document.

## How do you run `estimate_reading_time` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset how long to read C:/Documents/compte-rendu.txt?
/toolset how long to say C:/Documents/compte-rendu.txt at 150 words per minute?
```

Or call this tool directly by its name:

```text
/toolset estimate_reading_time C:/Documents/compte-rendu.txt
```

## Which parameters does `estimate_reading_time` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `reading_wpm` | whole number | No | The silent reading speed, from 40 to 1,000 words per minute. Default: 200. |
| `speaking_wpm` | whole number | No | The speaking speed, from 40 to 600 words per minute. Default: 130. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `estimate_reading_time`

You ask: "How long to say C:/Documents/compte-rendu.txt at 150 words per minute?"

Parameters sent:

```json
{
  "path": "C:/Documents/compte-rendu.txt",
  "speaking_wpm": 150
}
```

Answer of the tool:

```json
{
  "operation": "estimate_reading_time",
  "result": {
    "words": 32,
    "reading_time": "10 sec",
    "reading_seconds": 10,
    "speaking_time": "13 sec",
    "speaking_seconds": 13,
    "reading_wpm": 200,
    "speaking_wpm": 150
  },
  "assumptions": [
    "Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count.",
    "Usual speed used: 200 words per minute to read.",
    "Times are rounded up to a whole second."
  ]
}
```

This short text of 32 words takes about 13 seconds to say. Read silently, it takes 10 seconds.

## Good to know

- This is an estimate: pauses, audience questions, tables and images are not counted.
- The difficulty of the text does not change the calculation. Lower the speed for technical content.
- Durations are rounded up to the next second.

## Frequently asked questions

### How many words are in a 5-minute speech?

About 650 words at 130 words per minute. At 110 words per minute, a slower pace, plan for around 550 words instead. Read the text aloud to find your own speed.

### How long does it take to read 1,000 words?

About 5 minutes silently, at 200 words per minute. Aloud, at 130 words per minute, it takes a little under 8 minutes.

## Related tools

- [Count words, characters, lines or paragraphs in text](count-text-characters-words-sentences-lines.md): `count_text`
- [Analyse a text: frequent words, sentences, vocabulary](analyze-text-vocabulary-readability-frequent-words.md): `analyze_text`
- [Add hours and minutes: total and decimal hours](add-subtract-durations-hours-minutes-total-decimal.md): `add_subtract_durations`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
