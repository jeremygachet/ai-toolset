---
title: "Put 2, 4, 6 or 9 PDF pages on one sheet to save paper"
description: "Place several pages of a PDF on one A4 or Letter sheet to save paper, with margins, space between pages and optional borders."
lang: en
---

[Français](../fr/outils/tile-pages-on-sheets-plusieurs-pages-par-feuille.md)

# Put 2, 4, 6 or 9 PDF pages on one sheet to save paper

`tile_pages_on_sheets` shrinks the pages of a PDF and places 2, 4, 6 or 9 of them on each A4 or Letter sheet. The result is a new PDF, ready to print. A 6-page contract at 2 pages per sheet gives 3 A4 pages in landscape.

`tile_pages_on_sheets` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `tile_pages_on_sheets`?

- Print a long document using less paper.
- Hand out the slides of a presentation, 6 to a sheet.
- Make a sheet of thumbnails to proofread a layout at a glance.

## How do you run `tile_pages_on_sheets` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset 2 pages per A4 sheet for C:/Documents/contrat.pdf, into C:/Documents/eco.pdf
/toolset put 4 pages per A4 sheet of C:/Documents/rapport.pdf, with a frame around each, into C:/Documents/rapport-4.pdf
```

Or call this tool directly by its name:

```text
/toolset tile_pages_on_sheets C:/Documents/contrat.pdf 2 A4 C:/Documents/eco.pdf
```

## Which parameters does `tile_pages_on_sheets` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the starting PDF. |
| `pages_per_sheet` | `2`, `4`, `6`, `9` | Yes | The number of pages on each sheet. |
| `sheet_size` | `A4`, `Letter` | Yes | The size of the sheet. |
| `orientation` | `auto`, `portrait`, `landscape` | No | The direction of the sheet: `portrait`, `landscape` or `auto`. Default: `auto`, landscape for 2 and 6 pages, portrait for 4 and 9. |
| `margin_pt` | number | No | The margin around the sheet, in points. Default: 18 points, or 6.35 mm. |
| `gutter_pt` | number | No | The space between pages, in points. Default: 10 points, or about 3.5 mm. |
| `draw_borders` | `true` or `false` | No | `true` draws a grey frame where each page sits. Default: `false`. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `tile_pages_on_sheets`

You ask: "Put the contract on A4 sheets, 2 pages per sheet."

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "pages_per_sheet": 2,
  "sheet_size": "A4",
  "output_path": "C:/Documents/contrat-2-par-feuille.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "tile_pages_on_sheets",
  "result": {
    "page_count": 3,
    "original_page_count": 6,
    "empty_places_on_last_sheet": 0,
    "page_sizes": [
      {
        "pages": "1-3",
        "size": "297 x 210 mm"
      }
    ]
  },
  "outputs": [
    "C:/Documents/contrat-2-par-feuille.pdf"
  ],
  "assumptions": [
    "Pages run from left to right, then down. Each page of the new file is one side of a sheet.",
    "The sheet has a margin of 18 pt, and 10 pt between the pages."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, or properties such as title and author, nor the links and comments of changed pages. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

The 6 pages fit on 3 A4 sheets in landscape, with no empty slot. If you print double-sided, you need 2 sheets of paper.

## Good to know

- Pages run from left to right, then from top to bottom. This is not a booklet to fold: for that, use `make_booklet`.
- With the default margins, an A4 page is reduced to about 66% of its size at 2 per sheet, and to 46% at 4 per sheet.
- The new file loses links, comments, bookmarks and properties. A document with form fields is refused until it is flattened.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### How do I print 2 A4 pages on one A4 sheet?

Ask for 2 pages per A4 sheet, and print the resulting file at its actual size. Each page is reduced to about two-thirds, and the sheet is in landscape.

### Can I put 3 or 8 pages on each sheet?

No, the tool only accepts 2, 4, 6 or 9 pages per sheet. Any other value is refused.

## Related tools

- [Print a PDF as a folded booklet, double-sided](make-booklet-fold-print-double-sided-brochure.md): `make_booklet`
- [Duplicate PDF pages or repeat an entire PDF in one file](duplicate-pages-repeat-copies-whole-document.md): `duplicate_pages`
- [Change PDF page size to A4, A5, A3 or Letter](resize-pages-change-paper-size-a4-letter.md): `resize_pages`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
