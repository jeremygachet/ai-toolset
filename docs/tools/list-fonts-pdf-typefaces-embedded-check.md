---
title: "Check the fonts in a PDF and whether they are embedded"
description: "List the fonts used in a PDF, their type and their pages, and spot those not embedded before sending the file to a printer."
lang: en
---

[Français](../fr/outils/list-fonts-polices-incorporees.md)

# Check the fonts in a PDF and whether they are embedded

`list_fonts` lists the fonts in a PDF, with their type, the pages where they are used and whether they are in the file. A font that is not embedded may be replaced by another on a computer that does not have it. For example, it reports that a Helvetica font is not embedded and is used on pages 1 to 6.

`list_fonts` is a tool of [Toolset](../toolset.md), in the [Reading a PDF](../toolset.md#reading-a-pdf) family. It runs on your computer, in Claude Code.

## When should you use `list_fonts`?

- Check a document before sending it to a printer that asks for embedded fonts.
- Understand why a PDF looks different on another computer.
- Find the font used in a brochure.

## How do you run `list_fonts` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset which fonts are in C:/Documents/contrat.pdf, and are they embedded?
/toolset list the fonts of C:/Documents/rapport.pdf with their pages
```

Or call this tool directly by its name:

```text
/toolset list_fonts C:/Documents/contrat.pdf
```

## Which parameters does `list_fonts` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the PDF. All its pages are examined. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `list_fonts`

You ask: "Are the fonts in this contract embedded?"

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "list_fonts",
  "result": {
    "font_count": 1,
    "not_embedded_count": 1
  },
  "assumptions": [
    "Fonts that only form fields or comments use are not listed."
  ],
  "untrusted_content": {
    "fonts": [
      {
        "name": "Helvetica",
        "type": "Type1",
        "embedded": false,
        "subset": false,
        "pages": "1-6"
      }
    ]
  }
}
```

No. The contract uses a single font, Helvetica, and it is not in the file (`embedded` is `false`).

## Good to know

- Fonts used only in form fields or comments are not listed.
- A scanned text, or text turned into a drawing, has no font, so none appears.
- The tool checks but does not embed missing fonts. This is done when exporting, in the original software.

## Frequently asked questions

### What does "embedded font" mean in a PDF?

The drawings of the letters are stored in the file. The document then looks the same everywhere, even if the font is not installed.

### What does `subset` mean in the list of fonts?

`subset` means only the characters used in the document are embedded, not the whole font. This is common, and it keeps the file lighter.

## Related tools

- [Check whether a PDF is in CMYK or RGB colour](list-color-spaces-pdf-colour-mode-cmyk-rgb.md): `list_color_spaces`
- [PDF too large? Find what takes up the most space](analyze-file-size-pdf-too-heavy-what-weighs.md): `analyze_file_size`
- [Read PDF metadata: author, dates, fonts, size, attachments](inspect-all-pdf-metadata-author-dates.md): `inspect_all`

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
