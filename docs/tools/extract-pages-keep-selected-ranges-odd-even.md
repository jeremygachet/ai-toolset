---
title: "Extract pages from PDF, including odd and even pages"
description: "Keep only the useful pages of a PDF, such as 3-4, the even or odd pages, in the order you give. The original document does not change."
lang: en
---

[Français](../fr/outils/extract-pages-extraire-pages-choisies.md)

# Extract pages from PDF, including odd and even pages

`extract_pages` copies the chosen pages of a PDF into a new file. You give page numbers, ranges, or the even or odd pages, and the tool follows your order. For example, "3-4" in a 6-page contract gives a 2-page PDF, and the contract stays intact.

`extract_pages` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `extract_pages`?

- Send a client only the two pages that concern them, not the whole document.
- Recover the odd pages of a double-sided scanned document.
- Pull an appendix or a table out of a long report.

## How do you run `extract_pages` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset extract pages 3 and 4 of C:/Documents/contrat.pdf into C:/Documents/prix.pdf
/toolset keep the odd pages of C:/Documents/contrat.pdf in C:/Documents/impaires.pdf
```

Or call this tool directly by its name:

```text
/toolset extract_pages C:/Documents/contrat.pdf 3-4 C:/Documents/prix.pdf
```

## Which parameters does `extract_pages` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the starting PDF. |
| `pages` | text | Yes | The pages to keep: `"1-3,5,8-last"`, `all`, `odd` (odd pages) or `even` (even pages). The first page is number 1. The order and any repeats are kept, and `5-3` runs backwards. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `extract_pages`

You ask: "Extract pages 3 and 4 from the contract."

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "pages": "3-4",
  "output_path": "C:/Documents/prix-et-preavis.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "extract_pages",
  "result": {
    "page_count": 2,
    "original_pages": "3-4"
  },
  "outputs": [
    "C:/Documents/prix-et-preavis.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

The new PDF has 2 pages: pages 3 and 4 of the contract, which cover the price and the notice period.

## Good to know

- The numbers refer to the position in the file, not the numbers printed at the bottom of the pages.
- The new file loses bookmarks, attachments, links between pages and properties such as the author.
- A form field keeps its look but can no longer be edited. An electronic signature is no longer valid.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### How do I extract a single page from a PDF?

Give its number, for example "extract page 5". The word `last` means the last page, so you do not have to count the pages.

### What happens if I ask for a page that does not exist?

The tool refuses and reminds you how many pages the document has. It does not create an incomplete file.

## Related tools

- [Delete pages from PDF without changing the original](delete-pages-remove-unwanted-keep-original.md): `delete_pages`
- [Split PDF into multiple files by page or page range](split-pdf-cut-into-separate-files.md): `split_pdf`
- [Extract text from a PDF, all pages or page by page](extract-text-read-pdf-pages.md): `extract_text`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
