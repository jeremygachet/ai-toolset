---
title: "Rule of three calculator: find the missing value"
description: "Solve a rule of three a/b = c/d: recipe for 6 people, proportional price or map scale. Give three values, and the tool finds the fourth."
lang: en
---

[Français](../fr/outils/solve-proportion-regle-de-trois.md)

# Rule of three calculator: find the missing value

`solve_proportion` solves a rule of three: it finds the missing value in the equation a/b = c/d from the other three. For example, if a recipe for 4 people needs 300 g of flour, 6 people need 450 g. The answer shows the full equation, so you can check the order of the values.

`solve_proportion` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `solve_proportion`?

- Scale the quantities of a recipe or an order.
- Work out a price in proportion to a quantity, a weight or a duration.
- Convert a distance measured on a map into the real distance.

## How do you run `solve_proportion` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset 300 g of flour for 4 people, how much for 6?
/toolset 3 metres of fabric cost €7.50, how much do 5 metres cost?
```

Or call this tool directly by its name:

```text
/toolset solve_proportion d 4 300 6
```

## Which parameters does `solve_proportion` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `solve_for` | `a`, `b`, `c`, `d` | Yes | The value to find: `a`, `b`, `c` or `d`. Do not give this value; give the other three. |
| `a` | number | No | The top of the first fraction, for example 4 people. |
| `b` | number | No | The bottom of the first fraction, for example 300 g. |
| `c` | number | No | The top of the second fraction, in the same unit as `a`. |
| `d` | number | No | The bottom of the second fraction, in the same unit as `b`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `solve_proportion`

You ask: "A recipe needs 300 g of flour for 4 people. How much for 6?"

Parameters sent:

```json
{
  "solve_for": "d",
  "a": 4,
  "b": 300,
  "c": 6
}
```

Answer of the tool:

```json
{
  "operation": "solve_proportion",
  "result": {
    "d": 450,
    "equation": "4 / 300 = 6 / 450"
  }
}
```

It needs 450 g of flour for 6 people. The equation reads: 4 people for 300 g, as 6 people for 450 g.

## Good to know

- The calculation only works if the two quantities are proportional: double one gives double the other.
- Keep the same unit on both sides: grams with grams, euros with euros.
- No value placed at the bottom of a fraction can be 0.

## Frequently asked questions

### What is the formula for the rule of three?

Cross-multiply, then divide: if a/b = c/d, then d = b × c / a. For the flour, 300 × 6 / 4 = 450.

### How do I work out a real distance using a map scale?

Multiply the distance on the map by the scale. At 1/25,000, 8 cm on the map is 200,000 cm, which is 2 km on the ground.

### Does the rule of three work if more people finish faster?

No, because it is an inverse proportion. If 4 people take 6 days, first work out the total work, 24 days, then divide: 3 people take 8 days.

## Related tools

- [Ratio calculator: simplify a ratio or split a total](simplify-or-split-ratio-reduce-and-divide-amount.md): `simplify_or_split_ratio`
- [Percentage calculator: find the percent, part or total](percentage-percent-part-whole-calculator.md): `percentage`
- [Unit price comparison: cheapest price per kilo or litre](compare-unit-prices-best-value-per-kilo-litre.md): `compare_unit_prices`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
