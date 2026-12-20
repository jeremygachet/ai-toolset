---
title: "Future value of a fixed monthly deposit calculator"
description: "Simulates a fixed amount paid in at the start of each month, at an assumed steady return: final value, total paid in, gain and an optional yearly increase."
lang: en
---

[Français](../fr/outils/recurring-investment-versement-mensuel-programme.md)

# Future value of a fixed monthly deposit calculator

`recurring_investment` calculates what a fixed amount paid in at the start of each month becomes, at an assumed constant return. For example, €100 a month for 10 years at 5% a year gives €15,592.93 from €12,000 paid in. The tool can also raise the payment each year by a set percentage.

`recurring_investment` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `recurring_investment`?

- Estimate the result of a regular saving effort under different return assumptions.
- Compare a fixed payment with one that rises each year.
- Separate, in a projection, what is paid in from what comes from the gains.

## How do you run `recurring_investment` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset €100 paid in at the start of each month for 10 years at 5% a year
/toolset €100 a month at 5% over 10 years, increasing the payment by 2% a year
```

Or call this tool directly by its name:

```text
/toolset recurring_investment 100 5 10
```

## Which parameters does `recurring_investment` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `monthly_investment` | number | Yes | The amount paid in at the start of each month. |
| `annual_return_percent` | number | Yes | The assumed return per year: 5 means 5%. The tool accepts 0 to 100%. |
| `years` | number | Yes | The term in years, up to 60. It must give a whole number of months: 1.5 gives 18 months. |
| `annual_step_up_percent` | number | No | The yearly increase in the payment, as a percentage. Default: 0. |
| `schedule` | `none`, `yearly`, `per_period` | No | The table of growth: `none` for no table, `yearly` one row per year, `per_period` one row per month. Default: `none`. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `recurring_investment`

You ask: "How much do €200 paid in at the start of each month for 15 years, at 4% a year, come to?"

Parameters sent:

```json
{
  "monthly_investment": 200,
  "annual_return_percent": 4,
  "years": 15
}
```

Answer of the tool:

```json
{
  "operation": "recurring_investment",
  "result": {
    "final_value": 49382.16,
    "total_invested": 36000,
    "gain": 13382.16,
    "gain_percent": 37.17
  },
  "assumptions": [
    "Deposits are made at the start of each month, and the yearly rate is divided by 12. The return is assumed constant."
  ]
}
```

You pay in €36,000 in total and the final value is €49,382.16. The gain of €13,382.16 assumes 4% every year, with no falls.

## Good to know

- The return is an assumption you choose. A real investment varies and can lose value.
- The annual rate is divided by 12. Fees, taxes and inflation are not counted.
- The tool takes no starting sum: in that case, use `compound_interest`.
- The result is neither a promise nor investment advice.

## Frequently asked questions

### Does paying in at the start or end of the month change much?

No, the difference is small. For €100 a month at 5% over 10 years, paying in at the start of the month gives €15,592.93 and at the end €15,528.23, a difference of €64.70.

### What does a payment that rises each year give?

It increases the total paid in and the final value. With €100 a month at first and 2% more each year, at 5% over 10 years, you pay in €13,139.67 and get €16,935.53. The last payment is €119.51.

## Related tools

- [Savings goal calculator: how much to save each month](savings-goal-how-much-to-save-monthly.md): `savings_goal`
- [Compound interest calculator with monthly contributions](compound-interest-savings-growth-monthly-deposits.md): `compound_interest`
- [Inflation calculator: future price and purchasing power](inflation-purchasing-power-future-price.md): `inflation`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-120-tools)
