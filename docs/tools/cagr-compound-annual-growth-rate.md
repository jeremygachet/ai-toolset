---
title: "CAGR calculator: compound annual growth rate between two values"
description: "Calculates the CAGR between a starting and an ending value: average rate per year, total growth, gain and years needed to double."
lang: en
---

[Français](../fr/outils/cagr-taux-croissance-annuel-moyen-tcam.md)

# CAGR calculator: compound annual growth rate between two values

`cagr` calculates the average annual growth rate, or CAGR, between two values. It is the constant rate that takes the first value to the second over a given number of years. For example, going from 1,000 to 2,000 over 10 years corresponds to 7.177% a year, not 10%.

`cagr` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `cagr`?

- Summarise the growth of turnover over several years.
- Compare two changes measured over different periods.
- Check a rate quoted in a market study or a business plan.

## How do you run `cagr` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset from €50,000 to €80,000 in 4 years, what is the average annual growth rate?
/toolset CAGR between 120,000 and 180,000 customers over 5 years
```

Or call this tool directly by its name:

```text
/toolset cagr 1000 2000 10
```

## Which parameters does `cagr` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `start_value` | number | Yes | The starting value, greater than 0. |
| `end_value` | number | Yes | The ending value, greater than 0. |
| `years` | number | Yes | The number of years between the two values, up to 200. From the end of 2022 to the end of 2026 is 4 years, even though it makes five year-end figures. |
| `decimals` | whole number | No | The number of decimal places for the gain, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `cagr`

You ask: "My turnover has gone from €50,000 to €80,000 in 4 years. What is the average annual rate?"

Parameters sent:

```json
{
  "start_value": 50000,
  "end_value": 80000,
  "years": 4
}
```

Answer of the tool:

```json
{
  "operation": "cagr",
  "result": {
    "cagr_percent": 12.468,
    "total_growth_percent": 60,
    "gain": 30000,
    "years_to_double": 5.9
  }
}
```

Total growth is 60%, or 12.468% a year on average. At that pace, turnover doubles in 5.9 years.

## Good to know

- Only the first and last values count: rises and falls in between do not show.
- Payments and withdrawals made during the period distort the rate, because the tool does not know about them.
- A past rate does not tell you what will follow.

## Frequently asked questions

### Why not divide the total growth by the number of years?

Because each year's growth is added to the growth of the years before. 60% over 4 years is not 15% a year: at 15%, €50,000 would become €87,450, not €80,000. The right rate is 12.468%.

### Can the CAGR be negative?

Yes, if the value falls. Going from 2,000 to 1,000 over 10 years gives -6.697% a year. In that case, the tool gives no doubling time.

## Related tools

- [Percentage change calculator: increase or decrease](percentage-change-increase-decrease-percent-calculator.md): `percentage_change`
- [Rule of 72 calculator: years for money to double](doubling-time-rule-of-72-double-money.md): `doubling_time`
- [Compound interest calculator with monthly contributions](compound-interest-savings-growth-monthly-deposits.md): `compound_interest`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
