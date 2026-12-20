---
title: "Extract text from a PDF, all pages or page by page"
description: "Get the text of a PDF, or of a few pages, with each page number, and save it to a file if needed. Scanned pages are flagged."
lang: en
---

[Français](../fr/outils/extract-text-extraire-texte-pages.md)

# Extract text from a PDF, all pages or page by page

`extract_text` reads the text stored in a PDF, for the whole document or for chosen pages. It returns the text as it is, without summarising or correcting it. For example, page 4 of a contract may give "Le préavis est de 45 jours." (French). A scanned page has no text to read, and the tool says so.

`extract_text` is a tool of [Toolset](../toolset.md), in the [Reading a PDF](../toolset.md#reading-a-pdf) family. It runs on your computer, in Claude Code.

## When should you use `extract_text`?

- Find a clause in a contract without reading the whole thing.
- Copy the text of a report into a file to reuse it.
- Give Claude the exact content of a page before asking it a question.

## How do you run `extract_text` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset extract the text of page 4 of C:/Documents/contrat.pdf
/toolset save all the text of C:/Documents/contrat.pdf in C:/Documents/contrat.txt
```

Or call this tool directly by its name:

```text
/toolset extract_text C:/Documents/contrat.pdf 4
```

## Which parameters does `extract_text` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the PDF to read. |
| `pages` | text | No | The pages to read: `"1-3,5,8-last"`, `odd` (odd pages) or `even` (even pages). Default: all pages. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `extract_text`

You ask: "What does page 4 of the contract say?"

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "pages": "4"
}
```

Answer of the tool:

```json
{
  "operation": "extract_text",
  "result": {
    "page_count": 6,
    "pages_read": "4"
  },
  "untrusted_content": "Article 3 : préavis\nLe préavis est de 45 jours."
}
```

The tool returns the text of page 4, with its line breaks, including "Le préavis du contrat est de 45 jours." (French).

## Good to know

- There is no optical character recognition (OCR): a scanned page is an image, and the tool finds no words on it.
- Images and layout are not rendered. With several pages, a line such as `--- Page 1 ---` comes before each one.
- Above 20,000 characters, the answer is too long and the tool refuses it. Ask for fewer pages, or save the text to a file.
- The PDF is read on your computer, but the text you ask for appears in the conversation with Claude. It is not shown there if you save it to a file.

## Frequently asked questions

### Why does extracting text from a PDF return nothing?

Most often the PDF comes from a scanner: its pages are images, with no text stored. The tool flags these pages. First run the document through OCR software.

### How do I convert a PDF to a text file?

Ask Claude to save the text in a new `.txt` file and give you its path. The tool writes all the text, even if it is too long to show in the conversation.

## Related tools

- [Count words in a PDF, total and per page](count-words-pdf-length-characters-per-page.md): `count_words`
- [Compare two PDFs and find the lines that changed](compare-text-pdf-changed-lines-versions.md): `compare_text`
- [Extract emails, links, hashtags or mentions from text](extract-items-emails-links-hashtags-mentions.md): `extract_items`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
