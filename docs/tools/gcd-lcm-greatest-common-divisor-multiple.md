---
title: "GCD and LCM calculator for two or more whole numbers"
description: "Find the greatest common divisor and least common multiple of 2 to 100 whole numbers, and check whether they are relatively prime."
lang: en
---

[Français](../fr/outils/gcd-lcm-calculer-pgcd-ppcm.md)

# GCD and LCM calculator for two or more whole numbers

`gcd_lcm` calculates the GCD, the greatest common divisor, and the LCM, the least common multiple, of a list of whole numbers. For example, for 48 and 180, the GCD is 12 and the LCM is 720. The tool also says whether the numbers are relatively prime, that is whether their GCD is 1.

`gcd_lcm` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `gcd_lcm`?

- Cut a surface into equal squares that are as large as possible, with no offcuts.
- Work out when two regular tasks fall on the same day.
- Simplify a fraction or find a common denominator.

## How do you run `gcd_lcm` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what are the GCD and LCM of 126 and 90?
/toolset find the LCM of 8, 12 and 20
```

Or call this tool directly by its name:

```text
/toolset gcd_lcm 48 180
```

## Which parameters does `gcd_lcm` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `integers` | list: whole number or text | Yes | The list of whole numbers, from 2 to 100 numbers. A number above 2^53 (about 9 quadrillion) is written in quotes to keep all its digits. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `gcd_lcm`

You ask: "What are the GCD and LCM of 126 and 90?"

Parameters sent:

```json
{
  "integers": [
    126,
    90
  ]
}
```

Answer of the tool:

```json
{
  "operation": "gcd_lcm",
  "result": {
    "gcd": 18,
    "lcm": 630,
    "coprime": false
  }
}
```

The largest number that divides both 126 and 90 is 18. The smallest number that appears in both times tables is 630. They are not relatively prime.

## Good to know

- Decimal numbers are refused. For 3.60 m and 2.40 m, count in centimetres.
- The minus sign is ignored. If the list contains 0, the LCM is 0.

## Frequently asked questions

### What is the largest square tile for a room 360 cm by 240 cm?

A tile 120 cm on each side, because 120 is the GCD of 360 and 240. You need 3 along the length and 2 along the width, with no cutting. The grout joints are not counted.

### Two tasks repeat every 12 and 18 days: when do they fall together?

Every 36 days, because 36 is the LCM of 12 and 18, if they started on the same day.

### What does "relatively prime" mean?

Two numbers are relatively prime when their only common divisor is 1. That is the case for 9 and 16, even though neither is a prime number.

## Related tools

- [Prime number checker and prime factorization calculator](check-prime-and-factor-divisors-factorization-calculator.md): `check_prime_and_factor`
- [Fraction calculator: add, subtract, multiply or divide](fraction-arithmetic-add-subtract-multiply-divide-calculator.md): `fraction_arithmetic`
- [Modulo calculator: quotient and remainder of a division](modulo-remainder-quotient-division.md): `modulo`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
