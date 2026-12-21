---
title: "Savings goal calculator: how much to save each month"
description: "Finds the monthly deposit needed to reach a savings goal by a given date, counting savings you already have and an optional interest rate."
lang: en
---

[Français](../fr/outils/savings-goal-combien-epargner-par-mois.md)

# Savings goal calculator: how much to save each month

`savings_goal` calculates how much to set aside each month to reach a sum within a given time. For example, to raise €12,000 in 12 months with no interest, you need €1,000 a month. The tool takes into account the savings you already have and an annual rate. It rounds the deposit up to the next cent.

`savings_goal` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `savings_goal`?

- Prepare a deposit, a trip or the purchase of equipment.
- Check whether a goal is realistic with your monthly budget.
- Build a reserve in a non-profit association or a small business.

## How do you run `savings_goal` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset how much to save each month to have €5,000 in 24 months at 0%?
/toolset goal of €10,000 in 36 months at 2%, with €1,500 already saved
```

Or call this tool directly by its name:

```text
/toolset savings_goal 12000 0 12
```

## Which parameters does `savings_goal` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `target_amount` | number | Yes | The sum to reach. |
| `annual_return_percent` | number | Yes | The interest rate per year: 2 means 2%. Enter 0 for savings without interest. Maximum: 100%. |
| `months` | whole number | Yes | The time in months, from 1 to 1200. |
| `current_savings` | number | No | The savings already available. Default: 0. |
| `schedule` | `none`, `yearly`, `per_period` | No | The table of growth: `none` for no table, `yearly` one row per year, `per_period` one row per month. Default: `none`. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `savings_goal`

You ask: "I have €1,500 and I want €10,000 in 3 years, with a savings account at 2%. How much a month?"

Parameters sent:

```json
{
  "target_amount": 10000,
  "annual_return_percent": 2,
  "months": 36,
  "current_savings": 1500
}
```

Answer of the tool:

```json
{
  "operation": "savings_goal",
  "result": {
    "monthly_deposit": 226.8,
    "final_balance": 10000.18,
    "total_paid_in": 9664.8,
    "total_interest": 335.38
  },
  "assumptions": [
    "Deposits are made at the end of each month, and the yearly rate is divided by 12. The deposit is rounded up, so that the target is reached.",
    "total_paid_in includes the current savings."
  ]
}
```

You need to pay in €226.80 at the end of each month. Of the €10,000.18 reached, €9,664.80 comes from you, starting savings included, and €335.38 from interest.

## Good to know

- Payments are made at the end of each month and the annual rate is divided by 12. A real savings account may count interest differently.
- The rate is assumed constant. Taxes and inflation are not counted.

## Frequently asked questions

### Why does the total reached slightly exceed the goal?

Because the payment is rounded up to the next cent, so that the sum is definitely reached. For €3,000 in 18 months with no interest, the tool gives €166.67 a month, or €3,000.06 in total.

### What does the tool say if I already have enough savings?

It gives a deposit of 0 and adds `reached_without_deposits`. This is also the case when the interest alone on your savings is enough to reach the sum in time.

## Related tools

- [Future value of a fixed monthly deposit calculator](recurring-investment-fixed-monthly-deposit-future-value.md): `recurring_investment`
- [Compound interest calculator with monthly contributions](compound-interest-savings-growth-monthly-deposits.md): `compound_interest`
- [Mortgage payment calculator with down payment](mortgage-home-loan-monthly-payment.md): `mortgage`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
