---
title: "Mean, median, standard deviation and quartiles calculator"
description: "Describe a set of numbers in one call: mean, median, mode, standard deviation, variance, quartiles and outliers, with Excel's conventions stated."
lang: en
---

[Français](../fr/outils/statistics-moyenne-mediane-ecart-type.md)

# Mean, median, standard deviation and quartiles calculator

`statistics` summarises a list of numbers: sum, mean, median, modes, minimum, maximum, standard deviation, variance, quartiles and outliers. For example, for 2, 4, 4, 4, 5, 5, 7 and 9, the mean is 5, the median 4.5 and the population standard deviation 2. The tool states the calculation method it uses.

`statistics` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `statistics`?

- Summarise delays, grades or amounts in a report.
- Spot an unusual value in a series of measurements.
- Compare the mean and the median when a few values are very large.

## How do you run `statistics` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset mean, median and standard deviation of 12, 15, 11, 14, 13 and 42
/toolset is there an outlier in 1,800, 1,950, 2,100, 2,200, 9,500?
```

Or call this tool directly by its name:

```text
/toolset statistics 2 4 4 4 5 5 7 9
```

## Which parameters does `statistics` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `values` | list: number | Yes | The list of numbers to describe, with at least one value. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `statistics`

You ask: "Describe this series of delays in days: 12, 15, 11, 14, 13, 42."

Parameters sent:

```json
{
  "values": [
    12,
    15,
    11,
    14,
    13,
    42
  ]
}
```

Answer of the tool:

```json
{
  "operation": "statistics",
  "result": {
    "count": 6,
    "sum": 107,
    "mean": 17.8333333333333,
    "median": 13.5,
    "modes": [],
    "min": 11,
    "max": 42,
    "range": 31,
    "sample_std_dev": 11.9233664150133,
    "population_std_dev": 10.8844945781705,
    "sample_variance": 142.166666666667,
    "population_variance": 118.472222222222,
    "q1": 12.25,
    "q3": 14.75,
    "outliers": [
      42
    ],
    "geometric_mean": 15.7276672216,
    "harmonic_mean": 14.5253738563,
    "skewness": 1.7324980984,
    "excess_kurtosis": 1.0997078926
  },
  "assumptions": [
    "Sample deviation and variance divide by n - 1 (Excel STDEV.S), population ones by n (STDEV.P).",
    "Quartiles use linear interpolation (Excel QUARTILE.INC); outliers are more than 1.5 x (q3 - q1) outside the quartiles.",
    "Skewness and kurtosis are population values; Excel SKEW and KURT differ."
  ]
}
```

The mean delay is about 17.8 days, but the median is 13.5 days. The value 42 is flagged as an outlier and pulls the mean upwards.

## Good to know

- The tool gives two standard deviations: `sample_std_dev` for a sample (STDEV.S in Excel) and `population_std_dev` for a whole population (STDEV.P in Excel).
- The `modes` list is empty if no value repeats.
- The geometric and harmonic means are missing if a value is zero or negative.
- For a column in a CSV file, use `analyze_columns`.

## Frequently asked questions

### Should you use the mean or the median?

The median, if a few values are far from the others. For salaries of €1,800, €1,950, €2,100, €2,200 and €9,500, the mean is €3,510, yet four people out of five earn less. The median, €2,100, describes the group better.

### Which standard deviation should you choose, sample or population?

Sample, if your values are part of a larger group, such as a survey. Population, if you have all the values, such as the grades of a whole class.

### How do you know that a value is an outlier?

The tool applies a common rule: a value is an outlier if it is more than 1.5 times the gap between the quartiles beyond them. This is not proof of an error, only a value to check.

## Related tools

- [Percentile calculator: P90, P95 or the rank of a value](percentile-rank-score-p90-p95.md): `percentile`
- [Weighted average calculator, with grades and coefficients](weighted-average-grade-coefficient-calculator.md): `weighted_average`
- [Analyse a CSV file: column types, empty cells, mean, median](analyze-columns-csv-statistics-mean-median.md): `analyze_columns`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-120-tools)
