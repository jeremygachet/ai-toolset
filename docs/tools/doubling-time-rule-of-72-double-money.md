---
title: "Rule of 72 calculator: years for money to double"
description: "Finds the exact time for a sum to double at a given rate, or the rate needed to double it in a set time, next to the rule of 72 estimate."
lang: en
---

[Français](../fr/outils/doubling-time-regle-de-72-doubler-capital.md)

# Rule of 72 calculator: years for money to double

`doubling_time` calculates how many years a sum takes to double at a given annual rate, or what rate is needed to double it within a period. For example, at 8% a year, a sum doubles in 9.01 years. The rule of 72, which divides 72 by the rate, gives 9 years: the tool shows both results.

`doubling_time` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `doubling_time`?

- Give an order of magnitude for an annual rate in a presentation.
- Check an estimate made in your head with the rule of 72.
- Work out how long a population, a volume of data or a price takes to double.

## How do you run `doubling_time` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset how many years for a sum to double at 4% a year?
/toolset what annual rate is needed to double a sum in 10 years?
```

Or call this tool directly by its name:

```text
/toolset doubling_time 8
```

## Which parameters does `doubling_time` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `annual_rate_percent` | number | No | The rate per year, greater than 0 and up to 200: 8 means 8%. Give this to find the time, without `target_years`. |
| `target_years` | number | No | The number of years wanted, up to 200. Give this to find the rate, without `annual_rate_percent`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `doubling_time`

You ask: "What rate is needed to double a sum in 10 years?"

Parameters sent:

```json
{
  "target_years": 10
}
```

Answer of the tool:

```json
{
  "operation": "doubling_time",
  "result": {
    "exact_rate_percent": 7.177,
    "rule_of_72_rate_percent": 7.2
  },
  "assumptions": [
    "Interest is added once a year."
  ]
}
```

It takes 7.177% a year. The rule of 72 gives a close figure, 7.2%.

## Good to know

- Interest is added once a year and stays invested.
- The rate is assumed constant, with no fees or taxes. The calculation does not tell you whether an investment really offers this rate.

## Frequently asked questions

### How do I use the rule of 72 in my head?

Divide 72 by the annual rate. At 6%, 72 / 6 = 12 years, for an exact time of 11.9 years. At 3%, the rule gives 24 years, against 23.45 years.

### Is the rule of 72 always reliable?

No, it drifts from the exact result when the rate is high. At 50% a year, it predicts 1.44 years, whereas the exact time is 1.71 years. Between 4% and 12%, the gap stays small.

## Related tools

- [Compound interest calculator with monthly contributions](compound-interest-savings-growth-monthly-deposits.md): `compound_interest`
- [CAGR calculator: compound annual growth rate between two values](cagr-compound-annual-growth-rate.md): `cagr`
- [Logarithm calculator: log, ln or any base, such as base 2](logarithm-log-ln-base-calculator.md): `logarithm`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
