---
title: "Weighted average calculator, with grades and coefficients"
description: "Calculate your average from grades and coefficients, or an average price by quantity. Each line's weight is shown in detail when you name it."
lang: en
---

[Français](../fr/outils/weighted-average-moyenne-ponderee-notes-coefficients.md)

# Weighted average calculator, with grades and coefficients

`weighted_average` calculates an average where each value counts according to its coefficient. For example, 14 with coefficient 4 and 11 with coefficient 2 give an average of 13, while the simple average is 12.5. If you name the lines, the tool also shows the share of each one in the result.

`weighted_average` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `weighted_average`?

- Calculate a term, competition or exam average.
- Find an average price when the quantities bought differ.
- Rate suppliers or candidates, giving more or less weight to each criterion.

## How do you run `weighted_average` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset average of 14 with coefficient 4 and 11 with coefficient 2
/toolset my average: Maths 14 coef 4, Français 11 coef 3, Anglais 16 coef 2
```

Or call this tool directly by its name:

```text
/toolset weighted_average 14 coef 4, 11 coef 2
```

## Which parameters does `weighted_average` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `items` | list: `value` number ; `weight` number ; `label` (optional) text | Yes | The list of lines. For each one, `value` is the value or grade, `weight` its coefficient (0 or more) and `label` an optional name, which adds the line-by-line detail. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `weighted_average`

You ask: "My average with Maths 14 coefficient 4, Français 11 coefficient 3 and Anglais 16 coefficient 2?"

Parameters sent:

```json
{
  "items": [
    {
      "value": 14,
      "weight": 4,
      "label": "Maths"
    },
    {
      "value": 11,
      "weight": 3,
      "label": "Français"
    },
    {
      "value": 16,
      "weight": 2,
      "label": "Anglais"
    }
  ]
}
```

Answer of the tool:

```json
{
  "operation": "weighted_average",
  "result": {
    "weighted_average": 13.4444444444444,
    "unweighted_average": 13.6666666666667,
    "total_weight": 9,
    "count": 3
  },
  "untrusted_content": [
    {
      "label": "Maths",
      "value": 14,
      "weight": 4,
      "weight_percent": 44.4444444444444,
      "contribution": 6.22222222222222
    },
    {
      "label": "Français",
      "value": 11,
      "weight": 3,
      "weight_percent": 33.3333333333333,
      "contribution": 3.66666666666667
    },
    {
      "label": "Anglais",
      "value": 16,
      "weight": 2,
      "weight_percent": 22.2222222222222,
      "contribution": 3.55555555555556
    }
  ]
}
```

The average is about 13.44. Maths counts for 44.4% of the result and adds 6.22 points.

## Good to know

- The average is not rounded: your school or competition may follow its own rounding rule.
- All values must be on the same scale. Convert a mark out of 10 before mixing it with marks out of 20.
- The detail is given for 100 lines at most.

## Frequently asked questions

### Should the coefficients add up to 100?

No, only the proportions count. Coefficients of 4 and 2 give the same result as 40 and 20.

### How do you calculate an average price with different quantities?

Use the quantities as coefficients. For 100 items at €10 and 300 items at €12, the average price is €11.50, not €11.

## Related tools

- [Mean, median, standard deviation and quartiles calculator](statistics-mean-median-standard-deviation.md): `statistics`
- [Percentage calculator: find the percent, part or total](percentage-percent-part-whole-calculator.md): `percentage`
- [Unit price comparison: cheapest price per kilo or litre](compare-unit-prices-best-value-per-kilo-litre.md): `compare_unit_prices`

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
