---
title: "Print a PDF as a folded booklet, double-sided"
description: "Arrange a PDF's pages in booklet order: 2 pages per side of an A4 or Letter sheet, blank pages added if needed, printed double-sided."
lang: en
---

[Français](../fr/outils/make-booklet-creer-livret-imprimer.md)

# Print a PDF as a folded booklet, double-sided

`make_booklet` prepares a PDF to print double-sided and then fold in half to form a booklet. It places two pages per side and adds blank pages to reach a multiple of 4. A 6-page document makes an 8-page booklet, on 2 sheets of paper.

`make_booklet` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `make_booklet`?

- Print a programme, guide or small catalogue at A5 on A4 paper.
- Mock up a brochure before the final print.
- Fold a small-format notice instead of stapling A4 sheets.

## How do you run `make_booklet` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset make an A4 booklet with C:/Documents/contrat.pdf, into C:/Documents/livret.pdf
/toolset prepare C:/Documents/rapport.pdf as a booklet on A4 sheets, with a fold line, into C:/Documents/brochure.pdf
```

Or call this tool directly by its name:

```text
/toolset make_booklet C:/Documents/contrat.pdf A4 C:/Documents/livret.pdf
```

## Which parameters does `make_booklet` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the starting PDF, with its pages in normal reading order. |
| `sheet_size` | `A4`, `Letter` | Yes | The size of the sheet before folding. A folded A4 sheet gives an A5 booklet. |
| `margin_pt` | number | No | The margin around the sheet, in points. Default: 12 points, or about 4.2 mm. |
| `draw_fold_line` | `true` or `false` | No | `true` draws a grey line where the fold goes. Default: `false`. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `make_booklet`

You ask: "Make an A4 booklet with the contract."

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "sheet_size": "A4",
  "output_path": "C:/Documents/livret.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "make_booklet",
  "result": {
    "page_count": 4,
    "original_page_count": 6,
    "paper_sheets": 2,
    "blank_pages_added": 2,
    "sides_left_right": [
      "blank|1",
      "2|blank",
      "6|3",
      "4|5"
    ]
  },
  "outputs": [
    "C:/Documents/livret.pdf"
  ],
  "assumptions": [
    "Print double-sided and flip on the short edge. The order is for reading from left to right.",
    "The sheet has a margin of 12 pt."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, or properties such as title and author, nor the links and comments of changed pages. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

You need 2 sheets of paper and 2 blank pages. `sides_left_right` shows what is printed on each side: the first side has page 1 on the right, which serves as the cover once the sheet is folded.

## Good to know

- Print double-sided, flipping on the short edge. With the long edge, every other side is upside down.
- All the sheets are meant to be stacked, then folded together down the middle.
- The order suits left-to-right reading.
- The new file loses links, comments, bookmarks and properties. A document with form fields is refused until it is flattened.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### Why must a booklet have a number of pages that is a multiple of 4?

Because a sheet folded in half makes 4 pages: two on the front and two on the back. If any are missing, `make_booklet` adds blank pages at the end.

### Should a booklet be printed on the long edge or the short edge?

Choose the short edge in the printer settings. The sheets are in landscape, and this choice keeps the back the same way up as the front.

## Related tools

- [Put 2, 4, 6 or 9 PDF pages on one sheet to save paper](tile-pages-on-sheets-n-up-printing-paper-saving.md): `tile_pages_on_sheets`
- [PDF page count, paper size and orientation](page-sizes-pdf-count-format-orientation.md): `page_sizes`
- [Change PDF page size to A4, A5, A3 or Letter](resize-pages-change-paper-size-a4-letter.md): `resize_pages`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
