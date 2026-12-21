---
title: "Rotate PDF pages and save the rotation in a new file"
description: "Turn one page or a whole PDF by 90, 180 or 270 degrees and keep the rotation in a new file. The bookmarks and links in the document are kept."
lang: en
---

[Français](../fr/outils/rotate-pages-tourner-page-droite-gauche.md)

# Rotate PDF pages and save the rotation in a new file

`rotate_pages` turns pages of a PDF by 90, 180 or 270 degrees and saves the result as a new file. Rotation runs clockwise and is added to the page's existing rotation. For example, 180 degrees turns a scanned page that is upside down the right way up.

`rotate_pages` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `rotate_pages`?

- Straighten scanned pages that are sideways or upside down.
- Show a table in landscape without tilting your head.
- Make a rotation permanent, as a viewer often forgets it when closed.

## How do you run `rotate_pages` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset turn page 2 of C:/Documents/contrat.pdf to the right into C:/Documents/p2.pdf
/toolset turn all pages of C:/Documents/versos.pdf 180 degrees into C:/Documents/versos-droits.pdf
```

Or call this tool directly by its name:

```text
/toolset rotate_pages C:/Documents/contrat.pdf 90 2 C:/Documents/droit.pdf
```

## Which parameters does `rotate_pages` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the starting PDF. |
| `degrees` | `90`, `180`, `270` | Yes | The angle, clockwise: `90` to the right, `270` to the left, `180` for a half turn. It is added to the current rotation. |
| `pages` | text | No | The pages to turn, such as `"1-3,5"`, `odd` (odd pages) or `even` (even pages), each named once. Default: all pages. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `rotate_pages`

You ask: "Turn page 2 of the contract a quarter turn to the right."

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "degrees": 90,
  "pages": "2",
  "output_path": "C:/Documents/contrat-page-2-tournee.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "rotate_pages",
  "result": {
    "page_count": 6,
    "rotated_pages": "2"
  },
  "outputs": [
    "C:/Documents/contrat-page-2-tournee.pdf"
  ],
  "assumptions": [
    "Pages turn clockwise from the way they are shown now."
  ],
  "warnings": [
    "Signatures in the file are no longer valid."
  ]
}
```

Only page 2 has turned. The other 5 pages keep their orientation.

## Good to know

- Only quarter turns are possible: the tool does not straighten a page tilted by a few degrees.
- Without page numbers, the whole document turns, and the response says so.
- The electronic signature of a signed file is no longer valid in the copy.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### How do I rotate a PDF to the left?

Ask for a quarter turn to the left: the tool uses 270 degrees, because it always counts clockwise.

### Does rotation reduce the quality of the pages?

No, images and text are not recalculated. The tool only changes the display direction saved in the page.

## Related tools

- [Insert a blank page and rearrange a PDF page by page](arrange-pages-rebuild-insert-blank-rotate.md): `arrange_pages`
- [PDF page count, paper size and orientation](page-sizes-pdf-count-format-orientation.md): `page_sizes`
- [Reorder or reverse the pages of a PDF](reorder-pages-change-order-reverse.md): `reorder_pages`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
