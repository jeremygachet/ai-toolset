---
title: "Random colour generator: pastel, vivid or dark"
description: "Get up to 24 random colours with their hex, RGB and HSL codes. Choose a pastel, vivid or dark tone, or a range of shades of a single hue."
lang: en
---

[Français](../fr/outils/random-colors-couleurs-aleatoires-hex.md)

# Random colour generator: pastel, vivid or dark

`random_colors` draws random colours and gives each one's hex, RGB and HSL codes, such as #ECA7DF, rgb(236, 167, 223) and hsl(311, 65%, 79%). You can ask for up to 24 colours and choose a style: pastel, vivid, dark, or a single hue from darkest to lightest.

`random_colors` is a tool of [Toolset](../toolset.md), in the [Random draws and identifiers](../toolset.md#random-draws-and-identifiers) family. It runs on your computer, in Claude Code.

## When should you use `random_colors`?

- Look for a palette idea for a poster, a website or a slide deck.
- Give each category in a mockup its own colour.
- Get the shades of one colour, from dark to light.

## How do you run `random_colors` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset draw 3 random pastel colours
/toolset give me 5 shades of one colour
/toolset suggest 4 dark colours
```

Or call this tool directly by its name:

```text
/toolset random_colors 3 pastel
```

## Which parameters does `random_colors` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `count` | whole number | No | The number of colours, from 1 to 24. Default: 1. |
| `mode` | `random`, `pastel`, `vibrant`, `dark`, `monochrome` | No | The style: `random` (all), `pastel` (light), `vibrant` (bright), `dark` (dark) or `monochrome` (one hue, from darkest to lightest). Default: `random`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `random_colors`

You ask: "Draw 3 random pastel colours"

Parameters sent:

```json
{
  "count": 3,
  "mode": "pastel"
}
```

Answer of the tool:

```json
{
  "operation": "random_colors",
  "result": {
    "colors": [
      {
        "hex": "#ECA7DF",
        "rgb": "rgb(236, 167, 223)",
        "hsl": "hsl(311, 65%, 79%)"
      },
      {
        "hex": "#F2F7B6",
        "rgb": "rgb(242, 247, 182)",
        "hsl": "hsl(64, 80%, 84%)"
      },
      {
        "hex": "#D5D3F8",
        "rgb": "rgb(213, 211, 248)",
        "hsl": "hsl(243, 71%, 90%)"
      }
    ]
  }
}
```

In this test, the colours are a pink, a pale yellow and a lavender blue. A new call draws others.

## Good to know

- Colours are drawn one at a time: the tool does not check that they go well together, or that the contrast is enough to read text.
- You cannot set the starting hue for the `monochrome` mode.

## Frequently asked questions

### What is the difference between HEX, RGB and HSL codes?

They describe the same colour in three ways. HEX and RGB give the amounts of red, green and blue. HSL gives the hue, the saturation and the lightness, which helps you lighten or darken a colour.

### What is a pastel colour?

It is a light, soft colour. In this tool, the `pastel` mode draws a lightness between 75 and 90% and a saturation between 55 and 85%, with any hue.

## Related tools

- [Random number generator between two limits](random-numbers-draw-values-range-unique.md): `random_numbers`
- [Convert a number to binary, decimal or hexadecimal](convert-number-base-binary-decimal-hexadecimal-octal.md): `convert_number_base`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
