---
title: "Add margins to PDF pages, for example for binding"
description: "Enlarge PDF pages with a different margin on each side, in mm or inches, in white or colour. The content keeps its original size."
lang: en
---

[Français](../fr/outils/add-margins-ajouter-marge-reliure.md)

# Add margins to PDF pages, for example for binding

`add_margins` adds space around PDF pages, with a measurement for each side. The pages grow and their content keeps its size. For example, 15 mm added to the left of an A4 page gives a page of 225 × 297 mm, with room for binding.

`add_margins` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `add_margins`?

- Leave space on the left for punch holes or binding.
- Create a free column on the right to annotate text by hand.
- Frame a page with a coloured background.

## How do you run `add_margins` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset add 15 mm to the left of C:/Documents/contrat.pdf into C:/Documents/relie.pdf
/toolset add 4 cm to the right of C:/Documents/contrat.pdf for my notes, nothing else, into C:/Documents/notes.pdf
```

Or call this tool directly by its name:

```text
/toolset add_margins C:/Documents/contrat.pdf 0 0 0 15 mm C:/Documents/relie.pdf
```

## Which parameters does `add_margins` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the starting PDF. |
| `top` | number | Yes | The space to add at the top. `0` to add nothing. |
| `right` | number | Yes | The space to add on the right. |
| `bottom` | number | Yes | The space to add at the bottom. |
| `left` | number | Yes | The space to add on the left. |
| `unit` | `pt`, `mm`, `in` | Yes | The unit for the four measurements: `mm`, `in` (inch, 25.4 mm) or `pt` (point, 1/72 of an inch). |
| `pages` | text | No | The pages to enlarge, such as `"1-3,5"`, `odd` (odd pages) or `even` (even pages), each named once. Default: all pages. |
| `background_color` | text | No | The colour of the margins, in `#RRGGBB` format, such as `#F2F2F2` for a light grey. Default: white. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `add_margins`

You ask: "Add 15 mm to the left of the contract for binding."

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "top": 0,
  "right": 0,
  "bottom": 0,
  "left": 15,
  "unit": "mm",
  "output_path": "C:/Documents/contrat-relie.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "add_margins",
  "result": {
    "page_count": 6,
    "changed_pages": "1-6",
    "page_sizes": [
      {
        "pages": "1-6",
        "size": "225 x 297 mm"
      }
    ]
  },
  "outputs": [
    "C:/Documents/contrat-relie.pdf"
  ],
  "assumptions": [
    "Every page changes, because pages was not given.",
    "The pages grow: their content keeps its size.",
    "The new margins are white."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, or properties such as title and author, nor the links and comments of changed pages. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

The 6 pages go from 210 to 225 mm wide. The new 15 mm strip is white, and the text has not shrunk.

## Good to know

- The final page is larger than the starting paper. To print on A4, follow up with `resize_pages`.
- The changed pages lose their links and comments. The file loses its bookmarks, attachments and properties, and signatures are no longer valid.
- A page with form fields is refused. Flatten the form first with `flatten_form_fields`.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### How do I add a binding margin and stay on A4?

Add the margin first, then bring the result back to A4 with `resize_pages`. With 15 mm more on the left, the content is reduced to about 93% of its size.

### How do I put the binding margin on the right side for double-sided printing?

Do two passes: the left margin on the odd pages (`odd`), then the right margin on the even pages (`even`) of the first result.

## Related tools

- [Crop PDF page edges in mm, inches or points](crop-pages-trim-edges-remove-borders.md): `crop_pages`
- [Change PDF page size to A4, A5, A3 or Letter](resize-pages-change-paper-size-a4-letter.md): `resize_pages`
- [Flatten a filled PDF form so its answers can't be changed](flatten-form-fields-lock-filled-answers-read-only.md): `flatten_form_fields`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
