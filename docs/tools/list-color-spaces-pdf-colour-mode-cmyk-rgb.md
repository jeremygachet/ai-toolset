---
title: "Check whether a PDF is in CMYK or RGB colour"
description: "Find the colour spaces of a PDF, page by page: RGB, CMYK, greyscale or spot colours. A simple check before printing."
lang: en
---

[Français](../fr/outils/list-color-spaces-verifier-couleurs-cmjn-rvb.md)

# Check whether a PDF is in CMYK or RGB colour

`list_color_spaces` shows how the colours of a PDF are stored: RGB for screens (`DeviceRGB`), CMYK for print (`DeviceCMYK`), grey or spot colours, with the pages concerned. In a report, it may show a CMYK banner on page 1 while the text is in RGB.

`list_color_spaces` is a tool of [Toolset](../toolset.md), in the [Reading a PDF](../toolset.md#reading-a-pdf) family. It runs on your computer, in Claude Code.

## When should you use `list_color_spaces`?

- Check a file before sending it to a printer that asks for CMYK.
- Find the page that still has an RGB image.
- Confirm that a document is entirely in greyscale.

## How do you run `list_color_spaces` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset is C:/Documents/rapport.pdf in CMYK or RGB?
/toolset which pages of C:/Documents/rapport.pdf contain RGB?
```

Or call this tool directly by its name:

```text
/toolset list_color_spaces C:/Documents/rapport.pdf
```

## Which parameters does `list_color_spaces` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the PDF. All its pages are examined. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `list_color_spaces`

You ask: "Is this report ready for printing in CMYK?"

Parameters sent:

```json
{
  "path": "C:/Documents/rapport.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "list_color_spaces",
  "result": {
    "color_space_count": 2
  },
  "assumptions": [
    "What a page draws without choosing a colour is black in DeviceGray, and is not listed. Comments and form fields are not read. \"Page Resource\" means that the page declares the colour space, used or not."
  ],
  "untrusted_content": {
    "color_spaces": [
      {
        "name": "DeviceCMYK",
        "found_in": [
          "Vector Operator"
        ],
        "pages": "1"
      },
      {
        "name": "DeviceRGB",
        "found_in": [
          "Vector Operator",
          "Image XObject"
        ],
        "pages": "1-4"
      }
    ]
  }
}
```

Not yet: the document mixes two modes. CMYK (`DeviceCMYK`) is used only on page 1, and RGB (`DeviceRGB`) is present on all 4 pages.

## Good to know

- `Page Resource` means that the page declares a colour space, with no proof that it uses it.
- What a page draws without choosing a colour is black, and is not listed. Comments and form fields are not read.
- The tool does not convert colours or measure how much ink is used.

## Frequently asked questions

### What is the difference between RGB and CMYK?

RGB mixes red, green and blue light for a screen. CMYK mixes cyan, magenta, yellow and black inks for printing. Some bright RGB colours cannot be printed exactly as they appear.

### How do I convert a PDF from RGB to CMYK?

This tool cannot do that, as it only checks. The conversion is done in the layout software, with the colour profile the printer asks for.

## Related tools

- [Check the fonts in a PDF and whether they are embedded](list-fonts-pdf-typefaces-embedded-check.md): `list_fonts`
- [PDF page count, paper size and orientation](page-sizes-pdf-count-format-orientation.md): `page_sizes`
- [Read PDF metadata: author, dates, fonts, size, attachments](inspect-all-pdf-metadata-author-dates.md): `inspect_all`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-120-tools)
