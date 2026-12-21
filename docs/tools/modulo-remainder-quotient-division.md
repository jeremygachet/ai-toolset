---
title: "Modulo calculator: quotient and remainder of a division"
description: "Get the quotient and remainder of a division, even with decimals or negative numbers, following the conventions of Excel, Python, JavaScript and C."
lang: en
---

[Français](../fr/outils/modulo-reste-division-euclidienne.md)

# Modulo calculator: quotient and remainder of a division

`modulo` divides one number by another and gives the whole-number quotient and the remainder. For example, 17 divided by 5 gives 3 remainder 2. The tool also says whether the division comes out exact. With a negative number, the remainder depends on the convention: for -7 and 3, Python and Excel give 2, while JavaScript and C give -1.

`modulo` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `modulo`?

- Share items into boxes and find out what is left over.
- Work out whether one number divides exactly into another.
- Understand why two languages give a different remainder with a negative number.

## How do you run `modulo` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset 250 bottles in boxes of 12, how many are left over?
/toolset what is the remainder of 1000 divided by 7?
/toolset calculate -7 modulo 3
```

Or call this tool directly by its name:

```text
/toolset modulo 17 5
```

## Which parameters does `modulo` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `dividend` | number or text | Yes | The number to divide. Above 2^53 (about 9 quadrillion), write it in quotes. |
| `divisor` | number or text | Yes | The number you divide by. It cannot be 0. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `modulo`

You ask: "I have 250 bottles to put into boxes of 12. How many are left over?"

Parameters sent:

```json
{
  "dividend": 250,
  "divisor": 12
}
```

Answer of the tool:

```json
{
  "operation": "modulo",
  "result": {
    "quotient": 20,
    "remainder": 10,
    "divisible": false
  }
}
```

You fill 20 boxes and 10 bottles are left over. The division does not come out exact.

## Good to know

- When the conventions give different remainders, the answer contains them all: `truncated` for JavaScript and C, `floored` for Excel and Python, and a Euclidean remainder that is never negative.
- The quotient is always a whole number: 7.5 divided by 2 gives 3, remainder 1.5.

## Frequently asked questions

### What is -7 modulo 3?

2 in Python and Excel, -1 in JavaScript and C. Both are correct: -7 = -3 × 3 + 2, and -7 = -2 × 3 - 1. Only the way the quotient is rounded changes.

### How do I convert 130 minutes into hours and minutes?

Divide by 60: the quotient gives the hours and the remainder gives the minutes. 130 minutes is 2 hours and 10 minutes.

### How do I check whether one number divides exactly by another?

It divides exactly when the remainder is 0. For example, 144 is divisible by 12. The tool shows this with `true` or `false` in `divisible`.

## Related tools

- [GCD and LCM calculator for two or more whole numbers](gcd-lcm-greatest-common-divisor-multiple.md): `gcd_lcm`
- [Prime number checker and prime factorization calculator](check-prime-and-factor-divisors-factorization-calculator.md): `check_prime_and_factor`
- [Add hours and minutes: total and decimal hours](add-subtract-durations-hours-minutes-total-decimal.md): `add_subtract_durations`

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
