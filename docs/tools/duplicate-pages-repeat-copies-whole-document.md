---
title: "Duplicate PDF pages or repeat an entire PDF in one file"
description: "Repeat a whole PDF from 2 to 20 times, or choose how many copies of each page you want. Handy for printing several copies in one print run."
lang: en
---

[Français](../fr/outils/duplicate-pages-repeter-document-pages.md)

# Duplicate PDF pages or repeat an entire PDF in one file

`duplicate_pages` repeats pages inside a new PDF. You can repeat the whole document from 2 to 20 times, or give a number of copies for each page. A 2-page annex repeated 3 times gives a 6-page file, original included.

`duplicate_pages` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `duplicate_pages`?

- Prepare a print file with several copies of a voucher or form.
- Double only the page to be signed in a contract.
- Repeat an exercise sheet before putting several on each sheet of paper.

## How do you run `duplicate_pages` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset repeat C:/Documents/annexe.pdf 3 times into C:/Documents/annexe-x3.pdf
/toolset in C:/Documents/annexe.pdf, make page 1 two copies and page 2 one copy, into C:/Documents/copies.pdf
```

Or call this tool directly by its name:

```text
/toolset duplicate_pages C:/Documents/annexe.pdf 3 C:/Documents/annexe-x3.pdf
```

## Which parameters does `duplicate_pages` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the starting PDF. |
| `repeat_count` | whole number | No | The total number of times the whole document appears, from 2 to 20, counting the first one. Give `repeat_count` or `page_copies`, not both. |
| `page_copies` | list: whole number | No | The number of copies of each page, in order, from 1 to 20: `[2,1,1]` doubles the first page of a 3-page document. You need one number for each page. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `duplicate_pages`

You ask: "I want the annex in 3 copies in one file."

Parameters sent:

```json
{
  "path": "C:/Documents/annexe.pdf",
  "repeat_count": 3,
  "output_path": "C:/Documents/annexe-x3.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "duplicate_pages",
  "result": {
    "page_count": 6,
    "original_page_count": 2
  },
  "outputs": [
    "C:/Documents/annexe-x3.pdf"
  ],
  "assumptions": [
    "The numbers of copies are totals, with the original included."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"annexe.pdf\" has a title or author."
  ]
}
```

The annex has 2 pages, so the new file has 6. The copies follow one another in full: pages 1 and 2, then 1 and 2, then 1 and 2.

## Good to know

- The numbers are totals, not additions: 3 gives three copies, not three more.
- With `page_copies`, the copies of the same page follow one another: page 1, page 1, page 2.
- The new file loses bookmarks, attachments and properties. Signatures are no longer valid.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### How do I print the same page twice on one sheet?

First double the page with `duplicate_pages`, then place 2 pages per sheet with `tile_pages_on_sheets`. Claude can chain the two tools if you give it the result you want.

### How do I duplicate a single page of a PDF?

Tell Claude which page to double. Claude fills in a number for each page: in a 4-page document, `[1,1,2,1]` doubles the third and keeps the others once.

## Related tools

- [Put 2, 4, 6 or 9 PDF pages on one sheet to save paper](tile-pages-on-sheets-n-up-printing-paper-saving.md): `tile_pages_on_sheets`
- [Insert a blank page and rearrange a PDF page by page](arrange-pages-rebuild-insert-blank-rotate.md): `arrange_pages`
- [Merge PDF files into one, choosing pages from each file](merge-pdfs-combine-files-select-pages.md): `merge_pdfs`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
