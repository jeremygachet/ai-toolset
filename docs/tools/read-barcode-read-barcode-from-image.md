---
title: "Read a barcode from a PNG or JPEG image"
description: "Reads EAN, UPC, Code 128, Code 39, Data Matrix, PDF417, Aztec and other barcodes in PNG or JPEG files, on your computer. Up to 100 images, with a check."
lang: en
---

[Français](../fr/outils/read-barcode-lire-code-barres-image-png-jpeg.md)

# Read a barcode from a PNG or JPEG image

`read_barcode` reads the barcodes in PNG or JPEG images: EAN-13, EAN-8, UPC, Code 128, Code 39, Code 93, ITF, Codabar, Data Matrix, PDF417 and Aztec. It runs on your computer. For each image, it gives the format and the text of every code found, and says whether the check digit is right.

`read_barcode` is a tool of [Toolset](../toolset.md), in the [Barcodes](../toolset.md#barcodes) family. It runs on your computer, in Claude Code.

## When should you use `read_barcode`?

- Get the number under a product barcode from a photo or a scan.
- Read the Data Matrix or PDF417 code of a label, a ticket or a delivery slip.
- Check a batch of up to 100 label images in one request, and see which ones have no readable code.

## How do you run `read_barcode` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset read the barcode in C:/Documents/etiquette-ean13.png
/toolset what do the codes in C:/Documents/colis1.jpg and colis2.jpg say?
/toolset read the Code 128 in C:/Documents/bordereau.png, take your time
```

Or call this tool directly by its name:

```text
/toolset read_barcode C:/Documents/etiquette-ean13.png ean13
```

## Which parameters does `read_barcode` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `paths` | list: text | Yes | The images to read, from 1 to 100 full paths of PNG or JPEG files, 4096 pixels on the longest side at most. Each image gets its own answer: one that cannot be read fails alone. |
| `formats` | list: `ean13`, `ean8`, `upca`, `upce`, `code128`, `code39`, `code93`, `itf`, `codabar`, `datamatrix`, `pdf417`, `aztec` | No | The formats to look for, among `ean13`, `ean8`, `upca`, `upce`, `code128`, `code39`, `code93`, `itf`, `codabar`, `datamatrix`, `pdf417` and `aztec`. Default: all 12. A short list is much faster, and one format about 10 times faster. If you know the kind of code, give it. |
| `effort` | `fast`, `normal`, `thorough` | No | How hard the tool tries on each image. `fast`: one pass, about 1 second. `normal`: also inverts the colours, stretches, turns by 90 degrees and enlarges, about 3 seconds. `thorough`: also reduces, enlarges 3 times and turns by 15 degrees, about 10 seconds. Default: `normal`. |
| `all` | `true` or `false` | No | `true` to find every code of the image, `false` to stop at the first one. Default: `true`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `read_barcode`

You ask: "Read the barcode in C:/Documents/etiquette-ean13.png."

Parameters sent:

```json
{
  "paths": [
    "C:/Documents/etiquette-ean13.png"
  ]
}
```

Answer of the tool:

```json
{
  "operation": "read_barcode",
  "result": {
    "images": 1,
    "codes": 1,
    "failed": 0
  },
  "warnings": [
    "Barcodes can be read wrong, most of all on damaged images. Check the text before you use it for stock, payment or health data.",
    "Code 39, ITF and Codabar have no check digit, so a wrong read cannot be noticed: check their text."
  ],
  "untrusted_content": [
    {
      "path": "C:/Documents/etiquette-ean13.png",
      "width": 346,
      "height": 211,
      "codes": [
        {
          "format": "ean13",
          "text": "5901234123457",
          "corners": [
            {
              "x": 34.5,
              "y": 105
            },
            {
              "x": 310.5,
              "y": 105
            }
          ],
          "check": "ok"
        }
      ]
    }
  ]
}
```

The image holds one EAN-13 code, 5901234123457, and its check digit is right (`check` is `ok`). The `corners` give the place of the code in the image, in pixels. The two warnings are always given: a read can be wrong, and some formats have no check digit.

## Good to know

- A barcode can be read wrong, most of all on a damaged, blurred or small image. Check the text before you use it for stock, payment or health data. The answer repeats this as a warning.
- Code 39, ITF and Codabar have no check digit, so a wrong read cannot be noticed. Compare their text with the label.
- `check` says `ok` when the check digit of the code is right. It cannot tell that a code was read from the wrong place on the image.
- Only PNG and JPEG images are read. A PDF, a GIF or a WebP file must first be saved as PNG or JPEG.
- A QR code is not read here: use `read_qr`.
- The times are for each image. If the call runs out of time, the answer says so and lists the images that were not read: send those again, with `fast` or a shorter list of `formats`.

## Frequently asked questions

### Why does the tool find no barcode in my image?

The code may be too small, blurred or cut at the edges. Leave some empty space around it, use a sharper picture, give the format in `formats`, or try `thorough`. The answer says what to try.

### Can I trust the number that is read?

For EAN, UPC and Code 128, the check digit tells that the read is very probably right. For Code 39, ITF and Codabar there is no such check, so look at the number yourself before you rely on it.

### Is the image sent to a website?

No. The image is read by a program on your computer. Only the text that the tool returns enters your conversation with Claude.

## Related tools

- [Create a barcode as a PNG or SVG file](create-barcode-barcode-generator-png-svg.md): `create_barcode`
- [Read or scan a QR code from an image (PNG or JPEG)](read-qr-read-qr-code-from-image.md): `read_qr`
- [Create a QR code as a PNG or SVG file](create-qr-qr-code-generator-png-svg.md): `create_qr`

## Release notes

### Toolset 2, 21 December 2026

- New tool.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
