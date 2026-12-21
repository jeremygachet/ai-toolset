---
title: "Exact power calculator, for example 2 to the power of 64"
description: "Raise a number to a positive, negative or decimal power and keep all its digits when possible: 2^64 gives 18446744073709551616."
lang: en
---

[Français](../fr/outils/power-calculer-puissance-exposant.md)

# Exact power calculator, for example 2 to the power of 64

`power` raises a number to a power. It keeps all the digits of the result when possible: 2 to the power of 64 gives 18,446,744,073,709,551,616, without rounding. The exponent can be negative or decimal: 2 to the power of -3 gives 0.125, and 9 to the power of 0.5 gives 3, the square root of 9.

`power` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `power`?

- Find how many values a key or identifier of n bits can take.
- Calculate a coefficient over several periods, such as 1.05 to the power of 10.
- Check an exercise on negative or decimal exponents.

## How do you run `power` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what is 2 to the power of 64?
/toolset calculate 1.5 to the power of 3
/toolset what is 10 to the power of -3?
```

Or call this tool directly by its name:

```text
/toolset power 2 10
```

## Which parameters does `power` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `base` | number | Yes | The number to raise to a power. |
| `exponent` | number | Yes | The exponent: a whole, negative or decimal number. An exponent of 0.5 gives the square root. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `power`

You ask: "How many different values can 64 bits give?"

Parameters sent:

```json
{
  "base": 2,
  "exponent": 64
}
```

Answer of the tool:

```json
{
  "operation": "power",
  "result": {
    "value": "18446744073709551616"
  }
}
```

64 bits allow 18,446,744,073,709,551,616 values. The number is given in quotes to keep all its digits.

## Good to know

- A negative number with a decimal exponent is refused. For a cube root, `evaluate_expression` accepts `cbrt(-8)`, which gives -2.
- Above about 1.8 × 10^308, the tool refuses the calculation instead of giving an infinite result.
- A root that does not come out exactly is rounded to 15 digits.

## Frequently asked questions

### What is a number to the power of 0?

1: for example, 5 to the power of 0 gives 1. For 0 to the power of 0, the tool also gives 1, a common convention that not all textbooks follow.

### What does a negative power mean?

It is the inverse of the positive power. 2 to the power of -3 is 1 divided by 2 to the power of 3, which is 1/8 or 0.125.

## Related tools

- [Logarithm calculator: log, ln or any base, such as base 2](logarithm-log-ln-base-calculator.md): `logarithm`
- [Formula calculator: powers, roots, sine and logarithms](evaluate-expression-math-formula-calculator.md): `evaluate_expression`
- [Compound interest calculator with monthly contributions](compound-interest-savings-growth-monthly-deposits.md): `compound_interest`

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
