---
title: "Crop PDF page edges in mm, inches or points"
description: "Trim the edges of a PDF in millimetres, inches or points, on all pages or some of them, and read the new page size in the response."
lang: en
---

[Français](../fr/outils/crop-pages-rogner-marges-bords.md)

# Crop PDF page edges in mm, inches or points

`crop_pages` trims the edges of PDF pages, with a measurement for each side: top, right, bottom and left. Removing 10 mm from each side of an A4 page gives a page of 190 × 277 mm. The cut part is hidden, but it stays in the file.

`crop_pages` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `crop_pages`?

- Reduce large white margins to read more comfortably on a tablet.
- Hide a black edge left by a scanner.
- Remove crop marks before displaying on screen.

## How do you run `crop_pages` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset trim 10 mm from each edge of C:/Documents/contrat.pdf into C:/Documents/net.pdf
/toolset trim 2 cm from the top of page 1 of C:/Documents/rapport.pdf and nothing else, into C:/Documents/rapport-rogne.pdf
```

Or call this tool directly by its name:

```text
/toolset crop_pages C:/Documents/contrat.pdf 10 10 10 10 mm C:/Documents/net.pdf
```

## Which parameters does `crop_pages` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the starting PDF. |
| `top` | number | Yes | The height to cut from the top of the page, as it appears on screen. `0` to cut nothing. |
| `right` | number | Yes | The width to cut from the right. |
| `bottom` | number | Yes | The height to cut from the bottom. |
| `left` | number | Yes | The width to cut from the left. |
| `unit` | `pt`, `mm`, `in` | Yes | The unit for the four measurements: `mm`, `in` (inch, 25.4 mm) or `pt` (point, 1/72 of an inch). |
| `pages` | text | No | The pages to trim, such as `"1-3,5"`, `odd` (odd pages) or `even` (even pages), each named once. Default: all pages. |
| `keep_page_box` | `true` or `false` | No | `true` shrinks only the visible area and keeps the original size stored in the page. Default: `false`, where both shrink. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `crop_pages`

You ask: "Trim 10 mm from each side of the contract."

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "top": 10,
  "right": 10,
  "bottom": 10,
  "left": 10,
  "unit": "mm",
  "output_path": "C:/Documents/contrat-rogne.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "crop_pages",
  "result": {
    "page_count": 6,
    "cropped_pages": "1-6",
    "page_sizes": [
      {
        "pages": "1-6",
        "size": "190 x 277 mm"
      }
    ]
  },
  "outputs": [
    "C:/Documents/contrat-rogne.pdf"
  ],
  "assumptions": [
    "Every page changes, because pages was not given.",
    "Top, right, bottom and left are those of the page as it is shown."
  ],
  "warnings": [
    "What is cut off is hidden, not removed: it stays in the file. Do not crop to hide confidential content.",
    "Signatures in the file are no longer valid."
  ]
}
```

The 6 pages go from 210 × 297 mm to 190 × 277 mm. The text keeps its size.

## Good to know

- What is cut is only hidden. Never trim a page to hide confidential information: it can be recovered.
- The tool does not find margins by itself: you give the measurement for each side.
- The electronic signature of a signed file is no longer valid in the copy.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### Does trimming a PDF reduce its file size?

No, because the hidden content stays in the file. To see what makes a document heavy, use `analyze_file_size`.

### What is the difference between trimming and resizing a PDF?

Trimming cuts the edges and keeps the text at its size. Resizing changes the page format and scales all its content: that is the job of `resize_pages`.

## Related tools

- [Add margins to PDF pages, for example for binding](add-margins-binding-gutter-extra-space.md): `add_margins`
- [Change PDF page size to A4, A5, A3 or Letter](resize-pages-change-paper-size-a4-letter.md): `resize_pages`
- [PDF page count, paper size and orientation](page-sizes-pdf-count-format-orientation.md): `page_sizes`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
