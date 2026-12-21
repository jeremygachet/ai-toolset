---
title: "Roman numeral converter: numbers to letters and back"
description: "Read a date in Roman numerals or write a number in Roman numerals, from 1 to 3,999,999. Example: MCMXCIV = 1994 and 2026 = MMXXVI."
lang: en
---

[Français](../fr/outils/roman-numeral-convertir-chiffres-romains.md)

# Roman numeral converter: numbers to letters and back

`roman_numeral` converts Roman numerals into a number, or a number into Roman numerals. The tool works out the direction by itself: MCMXCIV gives 1994, and 2026 gives MMXXVI. It accepts numbers from 1 to 3,999,999 and refuses incorrect forms, such as IC for 99, giving the correct form instead.

`roman_numeral` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `roman_numeral`?

- Read a date carved on a building or shown at the end of a film.
- Number a century, a chapter or an appendix.
- Check a Roman numeral before printing or engraving it.

## How do you run `roman_numeral` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset write 2026 in Roman numerals
/toolset what does MDCCLXXXIX mean?
```

Or call this tool directly by its name:

```text
/toolset roman_numeral MCMXCIV
```

## Which parameters does `roman_numeral` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `value` | whole number or text | Yes | A whole number, such as `1994`, or Roman numerals, such as `MCMXCIV`. Lower case is accepted. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `roman_numeral`

You ask: "How do you write 2026 in Roman numerals?"

Parameters sent:

```json
{
  "value": 2026
}
```

Answer of the tool:

```json
{
  "operation": "roman_numeral",
  "result": {
    "roman": "MMXXVI"
  }
}
```

2026 is written MMXXVI: two thousands, two tens, then five and one.

## Good to know

- From 4,000 on, the thousands are written in brackets: 5,000 is written (V). In print, a bar is drawn over the V instead.
- Zero and negative numbers do not exist in Roman numerals and are refused.

## Frequently asked questions

### Should 4 be written IIII or IV?

IV is the standard form, and the only one the tool accepts. IIII is often seen on clock faces, but that is a separate convention.

### What year is MDCCLXXXIX?

1789. M is 1000, DCC is 700, LXXX is 80 and IX is 9.

### How do you write 49 in Roman numerals?

XLIX: XL for 40, then IX for 9. The form IL is incorrect, because I is only placed in front of V or X.

## Related tools

- [Convert a number to binary, decimal or hexadecimal](convert-number-base-binary-decimal-hexadecimal-octal.md): `convert_number_base`
- [Convert a date to ISO 8601 and a Unix timestamp](format-datetime-iso-8601-unix-timestamp.md): `format_datetime`
- [Formula calculator: powers, roots, sine and logarithms](evaluate-expression-math-formula-calculator.md): `evaluate_expression`

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
