---
title: "Delete pages from PDF without changing the original"
description: "Remove one or more pages from a PDF and save the rest in a new file. The original is kept, and you see a list of the pages deleted."
lang: en
---

[Français](../fr/outils/delete-pages-supprimer-pages-inutiles.md)

# Delete pages from PDF without changing the original

`delete_pages` creates a copy of a PDF without the pages you name. For example, removing pages 5 and 6 from a 6-page contract gives a new 4-page file. The original document is not changed, so you can always go back to it.

`delete_pages` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `delete_pages`?

- Remove blank pages from a scanned document when you know their numbers.
- Take out a cover page or the terms and conditions before sending.
- Lighten a meeting handout by keeping only the essentials.

## How do you run `delete_pages` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset remove pages 5 and 6 from C:/Documents/contrat.pdf into C:/Documents/court.pdf
/toolset delete the last page of C:/Documents/annexe.pdf and save the result in C:/Documents/annexe-a.pdf
```

Or call this tool directly by its name:

```text
/toolset delete_pages C:/Documents/contrat.pdf 5-6 C:/Documents/court.pdf
```

## Which parameters does `delete_pages` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the starting PDF. |
| `pages` | text | Yes | The pages to remove: `"1-3,5,8-last"`, `odd` (odd pages) or `even` (even pages). Each page is named only once. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `delete_pages`

You ask: "Remove pages 5 and 6 from the contract."

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "pages": "5-6",
  "output_path": "C:/Documents/contrat-court.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "delete_pages",
  "result": {
    "page_count": 4,
    "deleted_pages": "5-6"
  },
  "outputs": [
    "C:/Documents/contrat-court.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

The new file has 4 pages left. The original contract keeps its 6 pages.

## Good to know

- Numbers always refer to the original document, even if you remove several pages at once.
- The tool refuses to delete all the pages, or a page named twice, as in `1-3,2`.
- It does not detect blank pages: you give their numbers.
- The copy loses bookmarks, attachments and properties. Signatures are no longer valid.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### How do I delete a page from a PDF without editing software?

Give Claude the file path and the page number after `/toolset`. A new PDF is created without that page, in the location you choose.

### Is it better to delete or extract pages?

Choose the shorter list. To remove 2 pages out of 50, use `delete_pages`. To keep 2 pages out of 50, use `extract_pages`.

## Related tools

- [Extract pages from PDF, including odd and even pages](extract-pages-keep-selected-ranges-odd-even.md): `extract_pages`
- [Insert a blank page and rearrange a PDF page by page](arrange-pages-rebuild-insert-blank-rotate.md): `arrange_pages`
- [PDF page count, paper size and orientation](page-sizes-pdf-count-format-orientation.md): `page_sizes`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
