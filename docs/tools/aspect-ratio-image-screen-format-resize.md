---
title: "Aspect ratio calculator: 16:9, 4:3, and image resizing"
description: "Work out the width-to-height ratio of an image, video or screen, then the missing dimension to resize it without stretching it."
lang: en
---

[Français](../fr/outils/aspect-ratio-format-image-ecran-redimensionner.md)

# Aspect ratio calculator: 16:9, 4:3, and image resizing

`aspect_ratio` finds the aspect ratio of an image, video or screen from its width and height. For example, 1920 × 1080 is 16:9. If you give a new width, the tool calculates the height that keeps the proportions: for a width of 1280 pixels, it is 720 pixels.

`aspect_ratio` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `aspect_ratio`?

- Prepare an image for a website or presentation without stretching it.
- Check that a video is 16:9 or 9:16 before you publish it.
- Write a layout rule that reserves the space for an image.

## How do you run `aspect_ratio` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what is the aspect ratio of a 4000 x 3000 image?
/toolset resize 1920 x 1080 to a width of 1280: what height?
```

Or call this tool directly by its name:

```text
/toolset aspect_ratio 1920 1080 1280
```

## Which parameters does `aspect_ratio` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `width` | number | Yes | The starting width, in pixels or in another unit. |
| `height` | number | Yes | The starting height, in the same unit as the width. |
| `target_width` | number | No | The new width you want. The tool calculates the height. Do not give it together with `target_height`. |
| `target_height` | number | No | The new height you want. The tool calculates the width. Do not give it together with `target_width`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `aspect_ratio`

You ask: "My photo is 4000 × 3000 pixels. What height for a width of 1200?"

Parameters sent:

```json
{
  "width": 4000,
  "height": 3000,
  "target_width": 1200
}
```

Answer of the tool:

```json
{
  "operation": "aspect_ratio",
  "result": {
    "ratio": "4:3",
    "decimal_ratio": 1.33333333333333,
    "common_format": "4:3 Classic",
    "orientation": "landscape",
    "scaled_width": 1200,
    "scaled_height": 900
  }
}
```

The photo is 4:3, in landscape mode. With a width of 1200 pixels, it must be 900 pixels high.

## Good to know

- The tool does the calculation; it does not change the image file.
- The new size is not rounded to the pixel. The tool flags it when it has decimals.
- The starting dimensions have at most 3 decimal places.

## Frequently asked questions

### What height for a 16:9 image 1080 pixels wide?

607.5 pixels, so 607 or 608 once rounded. For a vertical 9:16 video, a width of 1080 pixels gives a height of 1920 pixels.

### Is a 1366 × 768 screen 16:9?

Almost. Its exact ratio is 683:384, about 1.779, while 16:9 is about 1.778. The tool therefore reports "16:9 Widescreen (approximate)".

## Related tools

- [Calculate the pixel density (PPI) of a screen](screen-ppi-pixel-density-monitor-diagonal.md): `screen_ppi`
- [Calculate the print size of an image from its pixels](image-print-size-photo-dpi-resolution-inches-cm.md): `image_print_size`
- [Rule of three calculator: find the missing value](solve-proportion-rule-of-three-calculator.md): `solve_proportion`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
