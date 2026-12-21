---
title: "Percentage change calculator: increase or decrease"
description: "Compare a starting value and an ending value: percentage change, difference and multiplier. Example: from 80 to 100 is a rise of 25%."
lang: en
---

[Français](../fr/outils/percentage-change-taux-evolution-hausse-baisse.md)

# Percentage change calculator: increase or decrease

`percentage_change` measures the change between a starting value and an ending value. It gives the rise or fall in percentage, the difference and the multiplier. For example, going from 80 to 100 is a rise of 25%, which is 20 more and a multiplier of 1.25. A fall is shown with a minus sign.

`percentage_change` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `percentage_change`?

- Compare revenue for one month or year with another.
- Measure a rise in rent, prices or salary.
- Track a technical indicator, such as response time before and after a change.

## How do you run `percentage_change` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset from 48,000 to 54,000, what is the percentage change?
/toolset a price goes from €850 to €680, what is the percentage drop?
```

Or call this tool directly by its name:

```text
/toolset percentage_change 80 100
```

## Which parameters does `percentage_change` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `from` | number | Yes | The starting value, the one being compared. It cannot be 0. |
| `to` | number | Yes | The ending value. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `percentage_change`

You ask: "My sales go from €48,000 to €54,000. What is the change?"

Parameters sent:

```json
{
  "from": 48000,
  "to": 54000
}
```

Answer of the tool:

```json
{
  "operation": "percentage_change",
  "result": {
    "change_percent": 12.5,
    "absolute_change": 6000,
    "multiplier": 1.125
  }
}
```

Sales rise by 12.5%, which is €6,000 more. Multiplying 48,000 by 1.125 gives 54,000, as expected.

## Good to know

- From 0, no percentage change exists: the tool refuses the calculation.
- If the starting value is negative, the percentage is calculated on its absolute value, and the tool warns you.
- The result covers the whole period. For an average rate per year, use `cagr`.

## Frequently asked questions

### Why does a 20% rise followed by a 20% fall not bring you back to the start?

Because the two percentages do not apply to the same value. 100 up 20% is 120, and 20% of 120 is 24, leaving 96. To go from 120 back to 100, the fall is about 16.7%.

### What is the difference between a percentage and percentage points?

Points measure the gap between two rates; the percentage measures their change. A rate going from 5% to 7% gains 2 points, but it increases by 40%. The tool gives both: 40 in `change_percent` and 2 in `absolute_change`.

## Related tools

- [Percentage calculator: find the percent, part or total](percentage-percent-part-whole-calculator.md): `percentage`
- [CAGR calculator: compound annual growth rate between two values](cagr-compound-annual-growth-rate.md): `cagr`
- [Inflation calculator: future price and purchasing power](inflation-purchasing-power-future-price.md): `inflation`

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
