---
title: "Insert a blank page and rearrange a PDF page by page"
description: "Rebuild a PDF from a plan in one go: page order, rotation of some pages, blank pages added, pages repeated or left out."
lang: en
---

[Français](../fr/outils/arrange-pages-composer-inserer-page-blanche.md)

# Insert a blank page and rearrange a PDF page by page

`arrange_pages` builds a new PDF by following a list, page after page. Each item is a page from the original, rotated if you ask, or a blank page. For example, "page 1, blank page, page 2 rotated" turns a 2-page annex into a 3-page document.

`arrange_pages` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `arrange_pages`?

- Add a blank page after the cover, so the text starts on a right-hand page.
- Change the order, rotate one page and remove another in a single pass.
- Repeat a separator page between two parts.

## How do you run `arrange_pages` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset add a blank after page 1 of C:/Documents/annexe.pdf, into C:/Documents/a.pdf
/toolset using C:/Documents/contrat.pdf, make C:/Documents/essai.pdf: page 3, blank page, then page 1 rotated right
```

Or call this tool directly by its name:

```text
/toolset arrange_pages C:/Documents/annexe.pdf [1, blank, 2] C:/Documents/annexe-recto.pdf
```

## Which parameters does `arrange_pages` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the starting PDF. |
| `page_plan` | list: `page` (optional) whole number ; `rotate` (optional) `90`, `180`, `270` ; `blank` (optional) `true` or `false` | Yes | The pages of the new file, in order. Each item is either `page`, its number in the original, with `rotate` if needed, or `blank` set to `true` on its own, for a blank page. `rotate` turns clockwise. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `arrange_pages`

You ask: "In the annex, add a blank page after page 1 and turn page 2 to the right."

Parameters sent:

```json
{
  "path": "C:/Documents/annexe.pdf",
  "page_plan": [
    {
      "page": 1
    },
    {
      "blank": true
    },
    {
      "page": 2,
      "rotate": 90
    }
  ],
  "output_path": "C:/Documents/annexe-recto.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "arrange_pages",
  "result": {
    "page_count": 3,
    "pages_left_out": "none",
    "pages_used_more_than_once": "none"
  },
  "outputs": [
    "C:/Documents/annexe-recto.pdf"
  ],
  "assumptions": [
    "Blank pages have the size of page 1 of the original."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"annexe.pdf\" has a title or author."
  ]
}
```

The new file has 3 pages: page 1, a blank page and page 2 turned a quarter turn. No page of the annex has been left out or repeated.

## Good to know

- A blank page takes the size of page 1 of the original.
- Pages missing from the plan are not carried over. The response lists them in `pages_left_out`: check it before you send the file.
- The new file loses bookmarks, attachments, links between pages and properties. Form fields can no longer be filled in and signatures are no longer valid.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### How do I add a blank page to a PDF?

Tell Claude which page to put it after, and which pages to keep. `arrange_pages` creates a new file with the blank page in the right place.

### Can I mix the pages of two different PDFs?

Not directly: `arrange_pages` reads only one file. First combine the two documents with `merge_pdfs`, then rebuild the result.

## Related tools

- [Reorder or reverse the pages of a PDF](reorder-pages-change-order-reverse.md): `reorder_pages`
- [Duplicate PDF pages or repeat an entire PDF in one file](duplicate-pages-repeat-copies-whole-document.md): `duplicate_pages`
- [Merge PDF files into one, choosing pages from each file](merge-pdfs-combine-files-select-pages.md): `merge_pdfs`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
