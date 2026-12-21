---
title: "Percentile calculator: P90, P95 or the rank of a value"
description: "Find the value at the 90th or 95th percentile of a set, or the rank of a result among the others. Excel's PERCENTILE.INC method is the default."
lang: en
---

[Français](../fr/outils/percentile-centile-rang-serie.md)

# Percentile calculator: P90, P95 or the rank of a value

`percentile` works in two directions. It finds the value below which a given percentage of a set falls, or the rank of a value in that set. For example, the 40th percentile of 15, 20, 35, 40 and 50 is 29 with linear interpolation, the method used by Excel's PERCENTILE.INC.

`percentile` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `percentile`?

- Track the P95 response time of an IT service.
- Place a grade, a salary or a delay among the others.
- Set a threshold that covers 90% of the cases observed.

## How do you run `percentile` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset 40th percentile of 15, 20, 35, 40, 50
/toolset what is the rank of 14 among 8, 10, 11, 12, 12, 14, 15, 17?
```

Or call this tool directly by its name:

```text
/toolset percentile 15 20 35 40 50 percentile 40
```

## Which parameters does `percentile` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `values` | list: number | Yes | The list of numbers in the set. The order does not matter. |
| `percentile` | number | No | The percentile to find, from 0 to 100: 95 for the P95. Do not give it together with `score`. |
| `score` | number | No | A value whose rank in the set you want. Do not give it together with `percentile`. |
| `method` | `linear`, `nearest_position`, `lower`, `higher`, `midpoint` | No | What to do when the percentile falls between two values, only with `percentile`. `linear` calculates an in-between value, `nearest_position` takes the nearest, `lower` the one below, `higher` the one above and `midpoint` their midpoint. Default: `linear`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `percentile`

You ask: "Here are ten response times in milliseconds. What is the P90?"

Parameters sent:

```json
{
  "values": [
    120,
    135,
    150,
    180,
    240,
    310,
    400,
    520,
    800,
    1500
  ],
  "percentile": 90
}
```

Answer of the tool:

```json
{
  "operation": "percentile",
  "result": {
    "value": 870,
    "percentile": 90,
    "method": "linear"
  },
  "assumptions": [
    "Linear interpolation between the two nearest values, as Excel PERCENTILE.INC."
  ]
}
```

The P90 is 870 ms: nine responses out of ten are faster. The value is not in the list, because it is calculated between 800 and 1,500.

## Good to know

- With few values, a high percentile depends a lot on the method and on the largest value.
- The rank counts values equal to yours as half. Excel's PERCENTRANK.INC counts them differently.

## Frequently asked questions

### What does P95 mean for a response time?

The P95 is the time that 95% of responses do not exceed. The remaining 5% are slower. This measure shows the slow responses that the average hides.

### Is the 50th percentile the median?

Yes. With the linear method, both calculations give the same result: 275 for the ten response times in the example.

### Why do two programs give different percentiles?

Because there are several methods when the percentile falls between two values. For 15, 20, 35, 40 and 50, the 40th percentile is 29, 20, 35 or 27.5, depending on the method. The tool states the method it used.

## Related tools

- [Mean, median, standard deviation and quartiles calculator](statistics-mean-median-standard-deviation.md): `statistics`
- [Analyse a CSV file: column types, empty cells, mean, median](analyze-columns-csv-statistics-mean-median.md): `analyze_columns`
- [Percentage calculator: find the percent, part or total](percentage-percent-part-whole-calculator.md): `percentage`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
