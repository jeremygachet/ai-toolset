---
title: "Mortgage payment calculator with down payment"
description: "Simulates a home purchase: amount borrowed, monthly payment and interest, plus the monthly total with property tax, insurance and service charges."
lang: en
---

[Français](../fr/outils/mortgage-simulation-pret-immobilier-mensualite.md)

# Mortgage payment calculator with down payment

`mortgage` calculates the monthly payment of a home loan from the price, the deposit, the rate and the term. For example, a €250,000 property with a €50,000 deposit, at 3.5% over 20 years, gives €1,159.92 a month, excluding insurance. The tool can add property tax, insurance and service charges.

`mortgage` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `mortgage`?

- Estimate the monthly budget for a purchase, including property tax and service charges.
- Compare several deposits or several terms.
- Work out the share of the price that the loan finances.

## How do you run `mortgage` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset monthly payment for a €250,000 home, €50,000 deposit, 3.5% over 20 years
/toolset the same loan with €1,200 property tax and €90 service charges a month: €250,000, €50,000 deposit, 3.5%, 20 years
```

Or call this tool directly by its name:

```text
/toolset mortgage 250000 50000 3.5 20
```

## Which parameters does `mortgage` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `home_price` | number | Yes | The price of the property, without notary fees (frais de notaire). |
| `down_payment_amount` | number | Yes | The deposit, as an amount rather than a percentage. Enter 0 if there is none. |
| `annual_rate_percent` | number | Yes | The nominal rate per year, excluding insurance: 3.5 means 3.5%. |
| `term_years` | number | Yes | The term in years, up to 50. It must give a whole number of months: 20.5 gives 246 months. |
| `annual_property_tax` | number | No | The property tax (taxe foncière), as an amount per year. |
| `annual_insurance` | number | No | The loan or home insurance, as an amount per year. |
| `monthly_hoa` | number | No | The service charges (charges de copropriété), as an amount per month. |
| `pmi_rate_percent` | number | No | An insurance specific to US loans, as a percentage of the loan per year. It only counts if the loan exceeds 80% of the price. Leave this field empty for a French loan. |
| `extra_monthly_payment` | number | No | An amount repaid on top each month. The loan then ends sooner. |
| `schedule` | `none`, `yearly`, `per_period` | No | The amortisation schedule: `none` for no table, `yearly` one row per year, `per_period` one row per month. Default: `none`. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `mortgage`

You ask: "I'm buying a €250,000 property with a €50,000 deposit, at 3.5% over 20 years. Include €1,200 of property tax and €480 of insurance a year, and €90 of service charges a month."

Parameters sent:

```json
{
  "home_price": 250000,
  "down_payment_amount": 50000,
  "annual_rate_percent": 3.5,
  "term_years": 20,
  "annual_property_tax": 1200,
  "annual_insurance": 480,
  "monthly_hoa": 90
}
```

Answer of the tool:

```json
{
  "operation": "mortgage",
  "result": {
    "loan_amount": 200000,
    "down_payment_percent": 20,
    "loan_to_value_percent": 80,
    "monthly_payment": 1159.92,
    "monthly_property_tax": 100,
    "monthly_insurance": 40,
    "monthly_hoa": 90,
    "total_monthly_payment": 1389.92,
    "number_of_payments": 240,
    "total_interest": 78380.66,
    "loan_and_interest": 278380.66
  },
  "assumptions": [
    "monthly_payment is loan and interest only. The yearly rate is nominal: it is divided by 12.",
    "Totals use the unrounded payment, so a bank that rounds each payment can differ by a few cents. Purchase costs such as notary fees are not included."
  ]
}
```

You borrow €200,000, repaid at €1,159.92 a month. With the tax, the insurance and the service charges, the budget is €1,389.92 a month. The interest comes to €78,380.66 over 20 years.

## Good to know

- `monthly_payment` covers only principal and interest. `total_monthly_payment` adds the extra amounts you entered.
- Notary fees, guarantee fees and arrangement fees are not included.
- The rate is nominal: it is divided by 12. A bank's totals may differ by a few cents.
- The tool does not say whether a bank would accept the loan.

## Frequently asked questions

### Is it better to borrow over 20 or 25 years?

That depends on your budget; the tool only shows the difference. For €200,000 at 3.5%, 20 years gives €1,159.92 a month and €78,380.66 of interest; 25 years gives €1,001.25 a month and €100,374.14 of interest. In practice, the rate often changes with the term.

### How do I add borrower's insurance to the monthly payment?

Convert it to an amount per year. Insurance of 0.30% of the amount borrowed on €200,000 costs €600 a year, or €50 a month: the total goes from €1,159.92 to €1,209.92.

### Does the deposit have to cover the notary fees?

The tool does not count them. Enter in `down_payment_amount` only the part of your deposit that pays for the property, once these fees have been deducted.

## Related tools

- [Loan payment calculator and amortisation schedule](loan-monthly-repayment-amortisation-schedule.md): `loan`
- [Savings goal calculator: how much to save each month](savings-goal-how-much-to-save-monthly.md): `savings_goal`
- [Percentage calculator: find the percent, part or total](percentage-percent-part-whole-calculator.md): `percentage`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
