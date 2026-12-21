---
title: "Change PDF page size to A4, A5, A3 or Letter"
description: "Change the page size of a PDF: from Letter to A4, from A4 to A5, or to a custom size. The content is scaled without being distorted."
lang: en
---

[Français](../fr/outils/resize-pages-convertir-format-a4-letter.md)

# Change PDF page size to A4, A5, A3 or Letter

`resize_pages` sets all pages of a PDF to the same size: A3, A4, A5, Letter, Legal, Tabloid, or a size in mm, inches or points. By default, the content is scaled up or down without distortion and centred. A US Letter page of 215.9 × 279.4 mm thus becomes an A4 page of 210 × 297 mm.

`resize_pages` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `resize_pages`?

- Print a US Letter document on A4 paper.
- Reduce an A4 document to A5 for a small notebook or an insert.
- Give the same size to all the pages of a merged file.

## How do you run `resize_pages` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset convert C:/Documents/lettre-us.pdf to A4, saved as C:/Documents/lettre-a4.pdf
/toolset make C:/Documents/contrat.pdf A5, saved as C:/Documents/contrat-a5.pdf
/toolset make C:/Documents/rapport.pdf pages of 200 x 200 mm, into C:/Documents/carre.pdf
```

Or call this tool directly by its name:

```text
/toolset resize_pages C:/Documents/lettre-us.pdf A4 C:/Documents/lettre-a4.pdf
```

## Which parameters does `resize_pages` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the starting PDF. |
| `page_size` | `A3`, `A4`, `A5`, `Letter`, `Legal`, `Tabloid`, `custom` | Yes | The size you want. `Letter`, `Legal` and `Tabloid` are US sizes. `custom` is for a free size, with `width`, `height` and `unit`. |
| `width` | number | No | The width of the pages, only with `custom` and required in that case. At least 12.7 mm. |
| `height` | number | No | The height of the pages, only with `custom` and required in that case. At least 12.7 mm. |
| `unit` | `pt`, `mm`, `in` | No | The unit of `width` and `height`, only with `custom`: `mm`, `in` (inch) or `pt` (point, 1/72 of an inch). |
| `orientation` | `auto`, `portrait`, `landscape` | No | `portrait`, `landscape` or `auto`. Default: `auto`, each page keeps its own direction; a `custom` size keeps its width and height. |
| `fit` | `contain`, `cover`, `stretch` | No | How the content is placed. `contain` keeps the whole page visible, with white edges if needed. `cover` fills the page and cuts off what sticks out. `stretch` fills the page by distorting it. Default: `contain`. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `resize_pages`

You ask: "Change this US letter to A4."

Parameters sent:

```json
{
  "path": "C:/Documents/lettre-us.pdf",
  "page_size": "A4",
  "output_path": "C:/Documents/lettre-a4.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "resize_pages",
  "result": {
    "page_count": 1,
    "page_sizes": [
      {
        "pages": "1",
        "size": "210 x 297 mm"
      }
    ]
  },
  "outputs": [
    "C:/Documents/lettre-a4.pdf"
  ],
  "assumptions": [
    "The content is scaled evenly and centred, with white borders where the proportions differ.",
    "Each page stays portrait or landscape, as it was."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, or properties such as title and author, nor the links and comments of changed pages. Signatures are no longer valid. \"lettre-us.pdf\" has a title or author."
  ]
}
```

The page is now 210 × 297 mm. Its content is reduced to about 97% and centred, with a white strip of about 1.3 cm at the top and bottom.

## Good to know

- All pages change: the tool does not let you choose some of them.
- The new file loses links, comments, bookmarks, attachments and properties. Signatures are no longer valid.
- A document with form fields is refused. Flatten it first with `flatten_form_fields`.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### What is the difference between A4 and Letter?

An A4 page measures 210 × 297 mm. A Letter page measures 215.9 × 279.4 mm: it is a little wider and shorter. Letter is the standard format in the United States.

### Can I convert a portrait PDF to landscape?

Yes, with `orientation` set to `landscape`, but the content is then reduced and surrounded by white, without being turned. To turn the page along with its content, use `rotate_pages`.

## Related tools

- [PDF page count, paper size and orientation](page-sizes-pdf-count-format-orientation.md): `page_sizes`
- [Add margins to PDF pages, for example for binding](add-margins-binding-gutter-extra-space.md): `add_margins`
- [Put 2, 4, 6 or 9 PDF pages on one sheet to save paper](tile-pages-on-sheets-n-up-printing-paper-saving.md): `tile_pages_on_sheets`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
