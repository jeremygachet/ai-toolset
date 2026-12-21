---
title: "Extract emails, links, hashtags or mentions from text"
description: "Pull every email address, link, hashtag or mention out of a text or file, without duplicates, and save them to a list."
lang: en
---

[Français](../fr/outils/extract-items-extraire-emails-liens-hashtags.md)

# Extract emails, links, hashtags or mentions from text

`extract_items` finds all the email addresses, links, hashtags or mentions in a text. In a report where marie.leroy@exemple.fr appears twice and support@exemple.fr once, it finds 3 addresses, 2 of them different. The list can be sorted and saved to a new file.

`extract_items` is a tool of [Toolset](../toolset.md), in the [Counting and analysing text](../toolset.md#counting-and-analysing-text) family. It runs on your computer, in Claude Code.

## When should you use `extract_items`?

- Find the contacts mentioned in a report or a long email thread.
- List the links in a document before checking them.
- Count the hashtags or accounts mentioned in posts.

## How do you run `extract_items` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset pull the email addresses from C:/Documents/compte-rendu.txt, without duplicates
/toolset list all the links in C:/Documents/compte-rendu.txt
/toolset find the mentions in "Merci @anna_b et @paul.r !"
```

Or call this tool directly by its name:

```text
/toolset extract_items C:/Documents/compte-rendu.txt emails
```

## Which parameters does `extract_items` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `kind` | `emails`, `urls`, `hashtags`, `mentions` | No | What to pull out: `emails` (email addresses), `urls` (links), `hashtags` or `mentions` (accounts preceded by @). |
| `kinds` | list: `emails`, `urls`, `hashtags`, `mentions` | No | Several kinds from one reading of the text, as a list: `["emails", "urls"]` gives the addresses and the links, and the result is given for each kind. The kinds are `emails`, `urls`, `hashtags` and `mentions`. Give `kinds` or `kind`, not both. No `cursor` here: for long lists, use `output_path`, which then has a line `[kind]` before the items of each kind. |
| `deduplicate` | `true` or `false` | No | `true` to list each item once, with its number of occurrences. Default: `false`. |
| `sort` | `appearance`, `asc`, `desc` | No | The order: `appearance` (order in the text), `asc` (A to Z) or `desc` (Z to A). Default: `appearance`. |
| `case_sensitive` | `true` or `false` | No | `true` to tell upper and lower case apart. Default: `false`. Refused for links, where upper case always counts. |
| `include_www` | `true` or `false` | No | Only for links: `false` to skip those that start with `www.` without `http`. Default: `true`. |
| `cursor` | whole number | No | The position to resume a long list from: the `next_cursor` value of the previous answer. Do not give it with `output_path`. |
| `output_path` | text | No | The full path of a new text file for the whole list, one item per line. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `extract_items`

You ask: "Pull the email addresses from C:/Documents/compte-rendu.txt, without duplicates"

Parameters sent:

```json
{
  "path": "C:/Documents/compte-rendu.txt",
  "kind": "emails",
  "deduplicate": true
}
```

Answer of the tool:

```json
{
  "operation": "extract_items",
  "result": {
    "found": 3,
    "unique": 2
  },
  "assumptions": [
    "An address is returned whole or left out, never shortened.",
    "For unique and deduplicate, capital letters make no difference."
  ],
  "untrusted_content": {
    "items": [
      {
        "item": "marie.leroy@exemple.fr",
        "count": 2
      },
      {
        "item": "support@exemple.fr",
        "count": 1
      }
    ]
  }
}
```

The file contains 3 addresses, 2 of them different: that of Marie Leroy, mentioned twice, and that of the support team.

## Good to know

- The tool reads addresses without checking that they exist or that links work.
- A link must start with `http://`, `https://` or `www.`. A bare domain, such as exemple.fr, is not picked up.
- An address with an accent before the @ sign is left out and flagged in a note.
- A number such as #123 is picked up with the hashtags.

## Frequently asked questions

### How do I extract email addresses from a PDF?

In two steps: `extract_text` saves the PDF's text to a file, then `extract_items` finds the addresses in it. Ask for both in the same sentence, and Claude chains them. A scanned PDF with no text will give nothing.

### How do I remove duplicates from a list of emails?

Put your list in a text file and ask for the emails "without duplicates". Addresses that differ only in upper and lower case are merged, and the tool shows how many times each appears.

## Related tools

- [Extract text from a PDF, all pages or page by page](extract-text-read-pdf-pages.md): `extract_text`
- [Count words, characters, lines or paragraphs in text](count-text-characters-words-sentences-lines.md): `count_text`
- [Remove duplicate rows from a CSV file, or mark them](handle-duplicates-remove-repeated-rows-csv.md): `handle_duplicates`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

### Toolset 2, 21 December 2026

- New field `kinds`: several kinds of items from one reading of the text.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
