---
title: "Interleave two PDFs to merge double-sided scans"
description: "Join scanned front and back sides held in two separate PDFs, one page from each in turn, even if the backs are in reverse order."
lang: en
---

[Français](../fr/outils/interleave-pdfs-alterner-recto-verso-scanne.md)

# Interleave two PDFs to merge double-sided scans

`interleave_pdfs` takes one page from each PDF in turn and joins them into a new file. It is mainly useful after a two-pass scan, with a scanner that reads only one side. Three fronts and three backs give a 6-page document in the right order.

`interleave_pdfs` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `interleave_pdfs`?

- Rebuild a double-sided document scanned one side at a time.
- Put scanned backs back in order, running from last page to first.
- Place each page's translation straight after the original.

## How do you run `interleave_pdfs` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset alternate C:/Documents/rectos.pdf, reversed versos.pdf into C:/Documents/r.pdf
/toolset alternate the pages of C:/Documents/contrat.pdf and C:/Documents/contrat-v2.pdf, in the same order, into C:/Documents/face-a-face.pdf
```

Or call this tool directly by its name:

```text
/toolset interleave_pdfs C:/Documents/rectos.pdf C:/Documents/versos.pdf true C:/Documents/recto-verso.pdf
```

## Which parameters does `interleave_pdfs` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the PDF whose page comes first, usually the fronts. |
| `path_b` | text | Yes | The full path of the second PDF, usually the backs. |
| `reverse_b` | `true` or `false` | Yes | `true` if the second PDF starts with its last page, as when you turn the stack over to scan the backs. `false` if both files are in the same order. |
| `output_path` | text | Yes | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `interleave_pdfs`

You ask: "I scanned the fronts, then turned the stack over for the backs. Put them together in the right order."

Parameters sent:

```json
{
  "path": "C:/Documents/rectos.pdf",
  "path_b": "C:/Documents/versos.pdf",
  "reverse_b": true,
  "output_path": "C:/Documents/recto-verso.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "interleave_pdfs",
  "result": {
    "page_count": 6,
    "page_count_a": 3,
    "page_count_b": 3
  },
  "outputs": [
    "C:/Documents/recto-verso.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"rectos.pdf\" has a title or author. \"versos.pdf\" has a title or author."
  ]
}
```

The first file contains pages 1, 3 and 5, the second contains pages 6, 4 and 2. The new PDF has 6 pages, from 1 to 6 in order.

## Good to know

- The tool always alternates one page from each file, and only two files at a time.
- If one file has more pages than the other, the extra pages go at the end and a warning says so. This is often a sign that the scanner skipped a page.
- The new file loses bookmarks, attachments and properties. Signatures are no longer valid.

## Frequently asked questions

### How do I scan double-sided with a single-sided scanner?

First scan all the fronts, turn the stack over, then scan all the backs into a second PDF. `interleave_pdfs` then puts the pages back in order.

### How do I know if the backs are in reverse order?

Open the second PDF: if its first page is the back of the last sheet, it is reversed and `reverse_b` is `true`. This is the case when the stack was turned over as one block.

## Related tools

- [Merge PDF files into one, choosing pages from each file](merge-pdfs-combine-files-select-pages.md): `merge_pdfs`
- [Reorder or reverse the pages of a PDF](reorder-pages-change-order-reverse.md): `reorder_pages`
- [Rotate PDF pages and save the rotation in a new file](rotate-pages-turn-clockwise-degrees-save.md): `rotate_pages`

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
