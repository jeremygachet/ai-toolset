---
title: "Calculate the pixel density (PPI) of a screen"
description: "Calculates a screen's PPI from its resolution and diagonal: pixel density, pixel size, aspect ratio and dimensions in centimetres."
lang: en
---

[Français](../fr/outils/screen-ppi-calculer-densite-pixels-ecran.md)

# Calculate the pixel density (PPI) of a screen

`screen_ppi` works out a screen's pixel density, in pixels per inch (PPI), from its width and height in pixels and its diagonal in inches. A 24-inch screen at 1920 × 1080 has about 91.8 PPI. The tool also gives its dimensions in centimetres.

`screen_ppi` is a tool of [Toolset](../toolset.md), in the [Units and screens](../toolset.md#units-and-screens) family. It runs on your computer, in Claude Code.

## When should you use `screen_ppi`?

- Compare the sharpness of two screens before buying.
- Find the real width of a screen in centimetres.
- Find the aspect ratio of a resolution, such as 16:9.

## How do you run `screen_ppi` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what is the PPI of a 27-inch screen at 2560 x 1440?
/toolset how wide is a 24-inch screen at 1920 x 1080?
```

Or call this tool directly by its name:

```text
/toolset screen_ppi 1920 1080 24
```

## Which parameters does `screen_ppi` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `width_px` | whole number | Yes | The width of the screen in pixels. |
| `height_px` | whole number | Yes | The height of the screen in pixels. |
| `diagonal_inches` | number | Yes | The diagonal of the screen in inches. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `screen_ppi`

You ask: "What is the PPI of a 24-inch screen at 1920 × 1080?"

Parameters sent:

```json
{
  "width_px": 1920,
  "height_px": 1080,
  "diagonal_inches": 24
}
```

Answer of the tool:

```json
{
  "operation": "screen_ppi",
  "result": {
    "ppi": 91.7877987534291,
    "dot_pitch_mm": 0.276725233037044,
    "aspect_ratio": "16:9",
    "megapixels": 2.0736,
    "width_cm": 53.1312447431125,
    "height_cm": 29.8863251680008
  }
}
```

The screen has about 91.8 pixels per inch. It measures about 53.1 cm by 29.9 cm, in 16:9 format.

## Good to know

- The calculation assumes square pixels.
- The diagonal is that of the picture area, not including the frame of the screen.

## Frequently asked questions

### What is the difference between PPI and DPI?

PPI counts the pixels per inch of a screen or an image. DPI counts the dots per inch of a printer. To prepare a print, use `image_print_size` instead.

### My diagonal is in centimetres, what should I do?

Divide it by 2.54 to get inches, or ask Claude to do it with `convert_unit` before calling `screen_ppi`.

## Related tools

- [Calculate the print size of an image from its pixels](image-print-size-photo-dpi-resolution-inches-cm.md): `image_print_size`
- [Aspect ratio calculator: 16:9, 4:3, and image resizing](aspect-ratio-image-screen-format-resize.md): `aspect_ratio`
- [Convert units: km, kg, litres, °C and GB in Claude Code](convert-unit-length-weight-temperature-bytes.md): `convert_unit`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
