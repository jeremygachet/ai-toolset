---
title: "Compound interest calculator with monthly contributions"
description: "Calculates the final value of savings earning compound interest: yearly, monthly or daily compounding, end-of-month deposits and a table by year."
lang: en
---

[Français](../fr/outils/compound-interest-calculer-interets-composes-epargne.md)

# Compound interest calculator with monthly contributions

`compound_interest` calculates what a sum becomes when interest earns interest itself. For example, €1,000 at 5% a year gives €1,628.89 after 10 years, of which €628.89 is interest. You can add a deposit at the end of each month and choose how often interest is added.

`compound_interest` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `compound_interest`?

- Project the value of savings at a fixed rate over several years.
- Compare yearly and monthly compounding at the same rate.
- Show how a sum grows year by year in training material.

## How do you run `compound_interest` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset €1,000 at 5% a year for 10 years, interest added each year
/toolset €5,000 at 3% over 5 years, yearly interest, with €100 paid in at the end of each month
```

Or call this tool directly by its name:

```text
/toolset compound_interest 1000 5 10 annually
```

## Which parameters does `compound_interest` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `principal` | number | Yes | The starting amount. It can be 0 if you give `monthly_contribution`. |
| `annual_rate_percent` | number | Yes | The nominal rate per year: 5 means 5%. The tool accepts 0 to 200%. |
| `years` | number | Yes | The term in years, up to 100. It must give a whole number of months: 1.5 gives 18 months. |
| `compounding` | `annually`, `semi_annually`, `quarterly`, `monthly`, `daily`, `continuous` | Yes | How often interest is added: `annually` each year, `semi_annually` every six months, `quarterly` every quarter, `monthly` each month, `daily` each day, `continuous` continuously. |
| `monthly_contribution` | number | No | A deposit at the end of each month. For a deposit at the start of the month, use `recurring_investment`. |
| `schedule` | `none`, `yearly`, `per_period` | No | The table of growth: `none` for no table, `yearly` one row per year, `per_period` one row per month. Default: `none`. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `compound_interest`

You ask: "What do €5,000 at 3% a year become over 5 years? Show each year."

Parameters sent:

```json
{
  "principal": 5000,
  "annual_rate_percent": 3,
  "years": 5,
  "compounding": "annually",
  "schedule": "yearly"
}
```

Answer of the tool:

```json
{
  "operation": "compound_interest",
  "result": {
    "final_balance": 5796.37,
    "total_paid_in": 5000,
    "total_interest": 796.37,
    "effective_annual_rate_percent": 3,
    "schedule": {
      "columns": [
        "year",
        "deposit",
        "interest",
        "balance"
      ],
      "rows": [
        [
          1,
          0,
          150,
          5150
        ],
        [
          2,
          0,
          154.5,
          5304.5
        ],
        [
          3,
          0,
          159.14,
          5463.64
        ],
        [
          4,
          0,
          163.91,
          5627.54
        ],
        [
          5,
          0,
          168.83,
          5796.37
        ]
      ]
    }
  },
  "assumptions": [
    "Each amount of the schedule is rounded on its own, so a row can be off by one cent."
  ]
}
```

The amount reaches €5,796.37, of which €796.37 is interest. Interest rises from €150 in the first year to €168.83 in the fifth, because it is added to the balance.

## Good to know

- The rate is nominal: with monthly compounding, it is divided by 12. The answer also gives the effective rate over one year.
- Between two additions of interest, for example for a deposit made during the year, money grows at the equivalent monthly rate.
- The rate stays the same for the whole term. Taxes and fees are not counted.
- This is a calculation based on your assumptions, not a forecast or investment advice.

## Frequently asked questions

### What is the compound interest formula?

Final amount = principal × (1 + rate)^number of years, when interest is added once a year. For €1,000 at 5% over 10 years: 1,000 × 1.05^10 = €1,628.89.

### Does monthly compounding earn more than yearly compounding?

Yes, a little, at the same nominal rate. €1,000 at 5% for 10 years gives €1,647.01 with monthly interest, against €1,628.89 with yearly interest. The effective rate is then 5.116% a year.

## Related tools

- [Simple interest calculator: formula, total and per year](simple-interest-principal-only-earnings-calculator.md): `simple_interest`
- [Future value of a fixed monthly deposit calculator](recurring-investment-fixed-monthly-deposit-future-value.md): `recurring_investment`
- [Rule of 72 calculator: years for money to double](doubling-time-rule-of-72-double-money.md): `doubling_time`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
