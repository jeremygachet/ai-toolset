---
title: "Ratio calculator: simplify a ratio or split a total"
description: "Reduce a ratio such as 12:18 to 2:3, then split an amount, a volume or a time into two parts that keep those proportions."
lang: en
---

[Français](../fr/outils/simplify-or-split-ratio-simplifier-rapport-partager-total.md)

# Ratio calculator: simplify a ratio or split a total

`simplify_or_split_ratio` simplifies a ratio between two numbers and can split a total in those proportions. For example, 4:6 simplifies to 2:3, which is 40% and 60%. With a total of 100, the two shares are 40 and 60. The tool accepts decimals too: 1.5:2 becomes 3:4.

`simplify_or_split_ratio` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `simplify_or_split_ratio`?

- Split a bill between two people according to their incomes.
- Prepare a mix, for example a concentrate to dilute.
- State a ratio between two quantities clearly, such as 150 sales for 100 returns.

## How do you run `simplify_or_split_ratio` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset simplify the ratio 12:18
/toolset split €1,500 according to a 2:3 ratio
```

Or call this tool directly by its name:

```text
/toolset simplify_or_split_ratio 4 6 100
```

## Which parameters does `simplify_or_split_ratio` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `a` | number | Yes | The first number of the ratio, greater than 0. |
| `b` | number | Yes | The second number of the ratio, greater than 0. |
| `total_to_split` | number | No | The total to share according to the ratio. Without it, the tool only simplifies. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `simplify_or_split_ratio`

You ask: "Split €1,500 between two partners according to a 2:3 ratio."

Parameters sent:

```json
{
  "a": 2,
  "b": 3,
  "total_to_split": 1500
}
```

Answer of the tool:

```json
{
  "operation": "simplify_or_split_ratio",
  "result": {
    "ratio": "2 : 3",
    "a_divided_by_b": 0.666666666666667,
    "percent_a": 40,
    "percent_b": 60,
    "share_a": 600,
    "share_b": 900
  },
  "assumptions": [
    "The shares are not rounded to cents or whole units."
  ]
}
```

The first partner receives €600 (40%) and the second €900 (60%).

## Good to know

- The split is only between two parts.
- The parts are not rounded: 100 split in 1:2 gives 33.3333333333333 and 66.6666666666667. Round them to the cent yourself.

## Frequently asked questions

### How do I prepare a 1:4 dilution?

Mix 1 part of product with 4 parts of water, so 5 parts in total. For 5 litres of mix, you need 1 litre of product and 4 litres of water. Check the label: some instructions write 1:4 for 1 part out of a total of 4.

### Does the ratio 2:3 mean two thirds?

No, not of the total. In a 2:3 ratio, the first part is two fifths of the total, or 40%. Two thirds is the size of the first part compared with the second.

## Related tools

- [Rule of three calculator: find the missing value](solve-proportion-rule-of-three-calculator.md): `solve_proportion`
- [Percentage calculator: find the percent, part or total](percentage-percent-part-whole-calculator.md): `percentage`
- [Bill splitter: share a bill equally, with tax and tip](split-bill-equal-shares-expense-splitter.md): `split_bill`

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
