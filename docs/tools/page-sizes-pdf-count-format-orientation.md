---
title: "PDF page count, paper size and orientation"
description: "Find how many pages a PDF has, their paper format (A4, Letter...), orientation and size in mm, even when the document mixes several formats."
lang: en
---

[Français](../fr/outils/page-sizes-nombre-pages-dimensions.md)

# PDF page count, paper size and orientation

`page_sizes` gives the number of pages in a PDF and their size in millimetres and points, with the name of the format when it is common. Pages of the same size are grouped together. In a 4-page report, for example, it shows that page 3 is A4 landscape and the others are portrait.

`page_sizes` is a tool of [Toolset](../toolset.md), in the [Reading a PDF](../toolset.md#reading-a-pdf) family. It runs on your computer, in Claude Code.

## When should you use `page_sizes`?

- Check the format of a document before sending it to a printer.
- Spot the Letter or landscape page that disrupts printing of a file.
- Count the pages of a PDF without opening it.

## How do you run `page_sizes` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset how many pages and what format for C:/Documents/rapport.pdf?
/toolset what is the size of page 1 of C:/Documents/lettre-us.pdf?
```

Or call this tool directly by its name:

```text
/toolset page_sizes C:/Documents/rapport.pdf
```

## Which parameters does `page_sizes` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the PDF. |
| `pages` | text | No | The pages to measure: `"1-3,5,8-last"`, `odd` (odd pages) or `even` (even pages). Default: all pages. The total number of pages is always given. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `page_sizes`

You ask: "Do all the pages of this report have the same format?"

Parameters sent:

```json
{
  "path": "C:/Documents/rapport.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "page_sizes",
  "result": {
    "page_count": 4,
    "sizes": [
      {
        "pages": "1-2,4",
        "format": "A4",
        "orientation": "portrait",
        "width_mm": 210,
        "height_mm": 297,
        "width_pt": 595.28,
        "height_pt": 841.89,
        "rotation": 0
      },
      {
        "pages": "3",
        "format": "A4",
        "orientation": "landscape",
        "width_mm": 297,
        "height_mm": 210,
        "width_pt": 841.89,
        "height_pt": 595.28,
        "rotation": 0
      }
    ]
  },
  "assumptions": [
    "Sizes are those of the page as readers show it, turned and cropped. Names such as A4 allow a difference of 6 pt (2 mm)."
  ]
}
```

All 4 pages are A4, but page 3 is landscape (`landscape`) and the others are portrait.

## Good to know

- The sizes are those of the page as displayed, after rotation and cropping. If a page is cropped, `before_crop` also gives its original size.
- A name such as A4 allows a margin of 2 mm. `other` means the format has no name known to the tool.
- `rotation` is the angle stored in the page, in degrees.

## Frequently asked questions

### How can I tell whether a PDF is A4?

Check `format`: it is `A4` for a page of 210 × 297 mm. If it is not, `resize_pages` can set the document to A4.

### Why are PDF page sizes given in points?

The point is the usual unit of the PDF format: it is 1/72 of an inch, or about 0.35 mm. An A4 page measures about 595 × 842 points. The tool gives both units.

## Related tools

- [Change PDF page size to A4, A5, A3 or Letter](resize-pages-change-paper-size-a4-letter.md): `resize_pages`
- [Rotate PDF pages and save the rotation in a new file](rotate-pages-turn-clockwise-degrees-save.md): `rotate_pages`
- [Read PDF metadata: author, dates, fonts, size, attachments](inspect-all-pdf-metadata-author-dates.md): `inspect_all`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
