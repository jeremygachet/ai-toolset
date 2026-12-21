---
title: "Formula calculator: powers, roots, sine and logarithms"
description: "Write a formula with brackets, powers, roots or trigonometric functions. A local tool calculates it and states the conventions it applies."
lang: en
---

[Français](../fr/outils/evaluate-expression-calculer-formule-mathematique.md)

# Formula calculator: powers, roots, sine and logarithms

`evaluate_expression` calculates a formula written on one line: the four operations, powers, brackets, roots, logarithms and trigonometry. For example, 2 + 3 × 4² gives 50, because the power is worked out before the multiplication, and the addition comes last. The tool flags the conventions that change the result, such as the unit of angles.

`evaluate_expression` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `evaluate_expression`?

- Check a multi-step calculation before putting it in a quote or a report.
- Calculate a length or an angle with `sqrt`, `sin`, `cos` or `tan`.
- Count combinations: `ncr(49, 5)` gives 1,906,884 draws of 5 numbers from 49.

## How do you run `evaluate_expression` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset calculate (1250 + 340) * 1.2 / 12
/toolset what is the square root of 3² + 4²?
/toolset calculate sin(30) + log(1000) with the angle in degrees
```

Or call this tool directly by its name:

```text
/toolset evaluate_expression 2 + 3 * 4^2
```

## Which parameters does `evaluate_expression` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `expression` | text | Yes | The formula, up to 500 characters. Write decimals with a point and thousands without a separator. Operators: `+ - * / ^`, `!` for the factorial and `%` for the remainder of a division. Functions: `sqrt`, `cbrt`, `root(x, n)`, `ln`, `log`, `log2`, `exp`, `abs`, `round`, `min`, `max`, `ncr`, `npr`, `sin`, `cos`, `tan` and their inverses. Constants: `pi`, `e`, `tau`, `phi`. |
| `angle_mode` | `degrees`, `radians` | No | The unit of angles: `degrees` for degrees, `radians` for radians. It is required as soon as the formula contains `sin`, `cos`, `tan` or their inverses. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `evaluate_expression`

You ask: "Calculate sin(30) + log(1000), with the angle in degrees."

Parameters sent:

```json
{
  "expression": "sin(30) + log(1000)",
  "angle_mode": "degrees"
}
```

Answer of the tool:

```json
{
  "operation": "evaluate_expression",
  "result": {
    "value": 3.5
  },
  "assumptions": [
    "Angles are in degrees.",
    "log is the logarithm in base 10; ln is the natural one."
  ]
}
```

The sine of 30 degrees is 0.5 and the decimal logarithm of 1,000 is 3, so the sum is 3.5. The answer reminds you that the angle is in degrees and that `log` is base 10.

## Good to know

- `%` is the remainder of a division, not a percentage: 17 % 5 gives 2. For 10%, the formula contains `10/100`.
- `1.250` is read as one and a quarter, never as one thousand two hundred and fifty.
- Chained powers are read from right to left: `2^3^2` is 512.

## Frequently asked questions

### Why does -2^2 give -4 and not 4?

Because the power is worked out before the minus sign: -2^2 is read as -(2^2), so -4. To square -2, write (-2)^2, which gives 4. Excel reads -2^2 differently and gives 4: the tool flags this for you.

### How do I add 20% to a price in a formula?

Multiply the price by (1 + 20/100). For €80, `80 * (1 + 20/100)` gives 96. Do not write `80 + 20%`: the tool rejects this sign as a percentage.

### Why does sin(30) sometimes give a negative result?

Because the calculator reads 30 as radians: the result is then about -0.988. In degrees, sin(30) is 0.5. `evaluate_expression` refuses to choose and asks for the unit of the angle.

## Related tools

- [Exact power calculator, for example 2 to the power of 64](power-exponent-calculator-exact-digits.md): `power`
- [Logarithm calculator: log, ln or any base, such as base 2](logarithm-log-ln-base-calculator.md): `logarithm`
- [Percentage calculator: find the percent, part or total](percentage-percent-part-whole-calculator.md): `percentage`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
