---
title: "Convert a number to binary, decimal or hexadecimal"
description: "Changes a number to another base, from 2 to 36: binary, octal, decimal, hexadecimal. Exact local conversion in Claude Code, even for very large numbers."
lang: en
---

[Français](../fr/outils/convert-number-base-convertir-binaire-decimal-hexadecimal.md)

# Convert a number to binary, decimal or hexadecimal

`convert_number_base` writes a number in another base, from 2 to 36: binary, octal, decimal, hexadecimal or any other base. For example, 255 in decimal gives FF in hexadecimal. The calculation is exact for large whole numbers, because the number is handled as text.

`convert_number_base` is a tool of [Toolset](../toolset.md), in the [Units and screens](../toolset.md#units-and-screens) family. It runs on your computer, in Claude Code.

## When should you use `convert_number_base`?

- Read a hexadecimal value: a colour, a memory address or an error code.
- Check a binary mask or file permissions written in octal.
- Do or check an exercise on number bases.

## How do you run `convert_number_base` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset convert 255 to hexadecimal
/toolset what is the binary 101101 in decimal?
/toolset write 493 in octal
```

Or call this tool directly by its name:

```text
/toolset convert_number_base 255 10 16
```

## Which parameters does `convert_number_base` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `number` | text | Yes | The number to convert, written in quotation marks and with no spaces inside. |
| `from_base` | whole number | Yes | The base of the starting number, from 2 to 36. |
| `to_base` | whole number | Yes | The target base, from 2 to 36. |
| `uppercase` | `true` or `false` | No | `true` to write the letters in capitals, `false` in lower case. Default: `true`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `convert_number_base`

You ask: "What is 255 in hexadecimal?"

Parameters sent:

```json
{
  "number": "255",
  "from_base": 10,
  "to_base": 16
}
```

Answer of the tool:

```json
{
  "operation": "convert_number_base",
  "result": {
    "value": "FF",
    "base": 16
  }
}
```

255 in base 10 is written FF in base 16.

## Good to know

- A negative number keeps its minus sign: the tool does not use two's complement.
- A fraction that does not end in the target base is cut off, and the tool says so.

## Frequently asked questions

### Why does 0.1 not come out exactly in binary?

Because 1/10 has an infinite number of digits in base 2, as 1/3 does in base 10. The tool gives the first digits and warns that the rest is cut off.

### Which bases are accepted?

All whole-number bases from 2 to 36. Above 9, the digits are the letters A to Z.

## Related tools

- [Encode and decode Base64, URL, HTML, hex or Morse](convert-encoding-base64-url-html-morse.md): `convert_encoding`
- [Convert units: km, kg, litres, °C and GB in Claude Code](convert-unit-length-weight-temperature-bytes.md): `convert_unit`
- [Roman numeral converter: numbers to letters and back](roman-numeral-ancient-numbers-converter.md): `roman_numeral`

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
