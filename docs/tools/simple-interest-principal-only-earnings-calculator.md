---
title: "Simple interest calculator: formula, total and per year"
description: "Calculates simple interest on a sum, with no interest on interest: amount owed, total and interest per year, for whole years or a few months."
lang: en
---

[Français](../fr/outils/simple-interest-calculer-interets-simples.md)

# Simple interest calculator: formula, total and per year

`simple_interest` calculates simple interest: it is always charged on the starting sum and never earns interest itself. For example, €1,000 at 5% for 3 years earns €150, or €50 a year, for a total of €1,150. The term can be a fraction of a year.

`simple_interest` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `simple_interest`?

- Work out the interest on a loan between family members repaid in one payment.
- Estimate interest over a few months or a few days.
- Compare simple and compound interest in a lesson.

## How do you run `simple_interest` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset simple interest on €2,000 at 4% for 1 year and a half
/toolset how much simple interest is due on €10,000 at 3% for 3 months?
```

Or call this tool directly by its name:

```text
/toolset simple_interest 1000 5 3
```

## Which parameters does `simple_interest` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `principal` | number | Yes | The starting sum, greater than 0. |
| `annual_rate_percent` | number | Yes | The rate per year: 5 means 5%. The tool accepts 0 to 500%. |
| `years` | number | Yes | The term in years, up to 100. A fraction is allowed: 0.5 for six months, 0.25 for three months. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `simple_interest`

You ask: "What is the simple interest on €2,000 lent at 4% for 18 months?"

Parameters sent:

```json
{
  "principal": 2000,
  "annual_rate_percent": 4,
  "years": 1.5
}
```

Answer of the tool:

```json
{
  "operation": "simple_interest",
  "result": {
    "interest": 120,
    "total": 2120,
    "interest_per_year": 80
  }
}
```

The interest is €120 and the sum to repay is €2,120. One full year represents €80.

## Good to know

- The principal is assumed to stay whole until the end. For a loan repaid gradually, use `loan`.
- For a term in days, the day-count basis matters: divide by 365 or by 360 depending on your contract.

## Frequently asked questions

### How do I work out simple interest by hand?

Multiply the principal by the rate, then by the term in years. For €2,000 at 4% for a year and a half: 2,000 × 0.04 × 1.5 = €120.

### What is the difference between simple and compound interest?

Simple interest is the same each year, while compound interest grows. €1,000 at 5% for 10 years gives €1,500 in simple interest and €1,628.89 in yearly compound interest.

### How do I calculate interest over 90 days?

Replace the term with 90/365 of a year. €10,000 at 3% for 90 days earns €73.97. On a 360-day basis, 90 days is a quarter of a year and earns €75.

## Related tools

- [Compound interest calculator with monthly contributions](compound-interest-savings-growth-monthly-deposits.md): `compound_interest`
- [Loan payment calculator and amortisation schedule](loan-monthly-repayment-amortisation-schedule.md): `loan`
- [Count the days between two dates, with weekdays and weekends](date-difference-days-between-weeks-months-count.md): `date_difference`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
