---
title: "Calculate the print size of an image from its pixels"
description: "Finds the largest print size of an image from its pixel dimensions and the chosen resolution (300 DPI, 150 DPI), in inches and centimetres."
lang: en
---

[Français](../fr/outils/image-print-size-taille-impression-image.md)

# Calculate the print size of an image from its pixels

`image_print_size` calculates the print size of an image from its dimensions in pixels and the chosen resolution in dots per inch. An image of 3000 × 2400 pixels printed at 300 DPI measures 10 × 8 inches, or 25.4 × 20.32 cm.

`image_print_size` is a tool of [Toolset](../toolset.md), in the [Units and screens](../toolset.md#units-and-screens) family. It runs on your computer, in Claude Code.

## When should you use `image_print_size`?

- Check whether a photo is large enough for a poster or a brochure.
- Choose a print resolution for the size you want.
- Find the format and the number of megapixels of an image.

## How do you run `image_print_size` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what size can I print a 3000 x 2400 image at 300 DPI?
/toolset a photo of 4000 x 3000 pixels, what size at 150 DPI?
```

Or call this tool directly by its name:

```text
/toolset image_print_size 3000 2400 300
```

## Which parameters does `image_print_size` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `width_px` | whole number | Yes | The width of the image in pixels. |
| `height_px` | whole number | Yes | The height of the image in pixels. |
| `target_dpi` | number | Yes | The print resolution wanted, in dots per inch. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `image_print_size`

You ask: "What size can I print a 3000 × 2400 image at 300 DPI?"

Parameters sent:

```json
{
  "width_px": 3000,
  "height_px": 2400,
  "target_dpi": 300
}
```

Answer of the tool:

```json
{
  "operation": "image_print_size",
  "result": {
    "width_in": 10,
    "height_in": 8,
    "width_cm": 25.4,
    "height_cm": 20.32,
    "megapixels": 7.2,
    "aspect_ratio": "5:4",
    "orientation": "landscape"
  }
}
```

At 300 DPI, the image can be printed at 25.4 × 20.32 cm.

## Good to know

- The tool calculates from the dimensions: it does not open the image or judge its sharpness.

## Frequently asked questions

### Which resolution should I choose for printing?

300 DPI is a common value for a document seen up close. A poster seen from a distance can use a lower value. Ask your printer which value they expect.

### Is an image of 3000 × 2000 pixels enough for A4?

At 300 DPI it measures 25.4 × 16.9 cm, slightly less than A4 (29.7 × 21 cm). At 240 DPI it measures about 31.8 × 21.2 cm and covers the page.

## Related tools

- [Calculate the pixel density (PPI) of a screen](screen-ppi-pixel-density-monitor-diagonal.md): `screen_ppi`
- [Aspect ratio calculator: 16:9, 4:3, and image resizing](aspect-ratio-image-screen-format-resize.md): `aspect_ratio`
- [Convert units: km, kg, litres, °C and GB in Claude Code](convert-unit-length-weight-temperature-bytes.md): `convert_unit`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
