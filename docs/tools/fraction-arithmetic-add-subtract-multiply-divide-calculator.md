---
title: "Fraction calculator: add, subtract, multiply or divide"
description: "Calculate with two fractions, mixed or decimal numbers: simplified result, mixed number and decimal value. Example: 1/2 + 1/3 = 5/6."
lang: en
---

[Français](../fr/outils/fraction-arithmetic-additionner-diviser-fractions.md)

# Fraction calculator: add, subtract, multiply or divide

`fraction_arithmetic` adds, subtracts, multiplies or divides two fractions and simplifies the result. For example, 1/2 + 1/3 = 5/6, which is about 0.833. The tool also accepts mixed numbers, such as 1 1/2, and decimals, such as 0.75. When the result is above 1, it also gives it as a mixed number.

`fraction_arithmetic` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `fraction_arithmetic`?

- Check a fractions exercise and how the result is simplified.
- Add measurements in fractions of an inch, such as 2 1/4 and 2/3.
- Convert a decimal number into a simplified fraction.

## How do you run `fraction_arithmetic` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what is 3/4 + 2/3?
/toolset divide 3/4 by 1/8
/toolset what is 2 1/4 - 2/3?
```

Or call this tool directly by its name:

```text
/toolset fraction_arithmetic 1/2 + 1/3
```

## Which parameters does `fraction_arithmetic` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `left` | text | Yes | The first number: a fraction (`1/2`), a mixed number with a space (`1 1/2`) or a decimal with a point (`0.75`). |
| `operator` | `+`, `-`, `*`, `/` | Yes | The operation: `+` adds, `-` subtracts, `*` multiplies, `/` divides. |
| `right` | text | Yes | The second number, written like the first. It cannot be 0 in a division. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `fraction_arithmetic`

You ask: "What is 3/4 + 2/3?"

Parameters sent:

```json
{
  "left": "3/4",
  "operator": "+",
  "right": "2/3"
}
```

Answer of the tool:

```json
{
  "operation": "fraction_arithmetic",
  "result": {
    "fraction": "17/12",
    "mixed_number": "1 5/12",
    "decimal": 1.41666666666667
  }
}
```

The sum is 17/12, that is 1 whole and 5/12, or about 1.417.

## Good to know

- A calculation covers two numbers. For a series of operations, Claude calls the tool several times.
- The fraction is exact. The decimal value is rounded to 15 digits when it does not end, as with 5/6.

## Frequently asked questions

### How do I divide by a fraction?

Multiply by the flipped fraction. 3/4 ÷ 1/8 becomes 3/4 × 8/1, which is 6: there are six eighths in three quarters.

### How do I write 0.375 as a fraction?

0.375 is 375/1000, which simplifies to 3/8. With the tool, add 0 to 0.375: the result is given as a simplified fraction.

## Related tools

- [GCD and LCM calculator for two or more whole numbers](gcd-lcm-greatest-common-divisor-multiple.md): `gcd_lcm`
- [Formula calculator: powers, roots, sine and logarithms](evaluate-expression-math-formula-calculator.md): `evaluate_expression`
- [Rule of three calculator: find the missing value](solve-proportion-rule-of-three-calculator.md): `solve_proportion`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-120-tools)
