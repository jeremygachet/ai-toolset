---
title: "Reorder or reverse the pages of a PDF"
description: "Move pages within a PDF using an order such as 6,1-5, or reverse the whole document. No page can be left out or repeated by mistake."
lang: en
---

[Français](../fr/outils/reorder-pages-changer-ordre-inverser.md)

# Reorder or reverse the pages of a PDF

`reorder_pages` saves a PDF with its pages in a different order. You write the order you want, such as "6,1-5" to put the sixth page first, or `reverse` to reverse everything. Each page must be named once: the tool refuses an order that leaves one out.

`reorder_pages` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `reorder_pages`?

- Put a scanned document back in order, from last page to first.
- Move a summary or signature page to the start of a file.
- Correct two swapped pages before sending.

## How do you run `reorder_pages` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset reverse the page order of C:/Documents/versos.pdf into C:/Documents/ordre.pdf
/toolset put page 6 of C:/Documents/contrat.pdf first and save it to C:/Documents/signatures-devant.pdf
```

Or call this tool directly by its name:

```text
/toolset reorder_pages C:/Documents/contrat.pdf 6,1-5 C:/Documents/signatures-devant.pdf
```

## Which parameters does `reorder_pages` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the starting PDF. |
| `order` | text | Yes | The new order, where each page of the document appears only once: `"5,1-4"`, or `reverse` to reverse it. A range such as `5-3` runs backwards. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `reorder_pages`

You ask: "Put page 6 of the contract first."

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "order": "6,1-5",
  "output_path": "C:/Documents/signatures-devant.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "reorder_pages",
  "result": {
    "page_count": 6,
    "original_pages": "6,1-5"
  },
  "outputs": [
    "C:/Documents/signatures-devant.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

The signature page opens the new file, followed by pages 1 to 5. `original_pages` gives the old number of each page, in the new order.

## Good to know

- The order must cover the whole document. To keep only part of it, use `extract_pages`, which also accepts a free order.
- The printed page numbers do not change.
- The new file loses bookmarks, attachments, links between pages and properties. Signatures are no longer valid.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### How do I move a page within a PDF?

Write the full new order. To place page 5 after page 1 in a 6-page document, the order is `1,5,2-4,6`. Claude can write it for you from your sentence.

### How do I reverse a scanned PDF that is back to front?

Ask Claude to reverse the page order: it uses the value `reverse`. If each page is also upside down, turn them 180 degrees afterwards with `rotate_pages`.

## Related tools

- [Insert a blank page and rearrange a PDF page by page](arrange-pages-rebuild-insert-blank-rotate.md): `arrange_pages`
- [Rotate PDF pages and save the rotation in a new file](rotate-pages-turn-clockwise-degrees-save.md): `rotate_pages`
- [Extract pages from PDF, including odd and even pages](extract-pages-keep-selected-ranges-odd-even.md): `extract_pages`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
