---
title: "Loan payment calculator and amortisation schedule"
description: "Calculates the monthly payment, total interest and total cost of a fixed-rate loan, with an amortisation table and the effect of extra payments."
lang: en
---

[Français](../fr/outils/loan-mensualite-pret-tableau-amortissement.md)

# Loan payment calculator and amortisation schedule

`loan` calculates the monthly payment of a fixed-rate loan, the total interest and the total cost. For example, €10,000 borrowed at 5% over 60 months gives a monthly payment of €188.71 and €1,322.74 of interest, excluding insurance. The tool can add the amortisation schedule, by year or by instalment.

`loan` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `loan`?

- Estimate the monthly payment of a car, renovation or personal loan before meeting a lender.
- Compare two terms for the same amount.
- Measure the effect of an extra payment at each instalment.

## How do you run `loan` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset What is the monthly payment on €15,000 at 4.5% over 48 months?
/toolset amortisation schedule by year for €15,000 at 4.5% over 48 months
/toolset €10,000 at 5% over 60 months with €50 extra per month
```

Or call this tool directly by its name:

```text
/toolset loan 10000 5 60
```

## Which parameters does `loan` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `principal` | number | Yes | The amount borrowed. |
| `annual_rate_percent` | number | Yes | The nominal rate per year: 5 means 5%. The tool accepts 0 to 200%. |
| `term_months` | whole number | Yes | The term in months, from 1 to 1200: 60 for 5 years. |
| `extra_payment_per_period` | number | No | An amount paid on top of each instalment. The loan then ends sooner. |
| `payment_frequency` | `monthly`, `biweekly`, `weekly` | No | The payment rhythm: `monthly` every month, `biweekly` every two weeks (term a multiple of 6 months), `weekly` every week (term a multiple of 3 months). Default: `monthly`. |
| `origination_fee` | number | No | The arrangement fee, as an amount. It is added to the total cost, not to the amount borrowed. |
| `schedule` | `none`, `yearly`, `per_period` | No | The amortisation schedule: `none` for no table, `yearly` one row per year, `per_period` one row per instalment. A table that is too long is refused: choose `yearly` instead. Default: `none`. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `loan`

You ask: "What is the monthly payment on €15,000 at 4.5% over 48 months, with the yearly schedule?"

Parameters sent:

```json
{
  "principal": 15000,
  "annual_rate_percent": 4.5,
  "term_months": 48,
  "schedule": "yearly"
}
```

Answer of the tool:

```json
{
  "operation": "loan",
  "result": {
    "payment": 342.05,
    "payment_frequency": "monthly",
    "number_of_payments": 48,
    "total_interest": 1418.51,
    "total_cost": 16418.51,
    "schedule": {
      "columns": [
        "year",
        "payment",
        "interest",
        "principal",
        "balance"
      ],
      "rows": [
        [
          1,
          4104.63,
          603.37,
          3501.26,
          11498.74
        ],
        [
          2,
          4104.63,
          442.53,
          3662.1,
          7836.64
        ],
        [
          3,
          4104.63,
          274.29,
          3830.34,
          4006.3
        ],
        [
          4,
          4104.63,
          98.32,
          4006.3,
          0
        ]
      ]
    }
  },
  "assumptions": [
    "The yearly rate is nominal: it is divided by 12. Payments are made at the end of each period.",
    "Totals use the unrounded payment, so a bank that rounds each payment can differ by a few cents. Borrower insurance is not included.",
    "Each amount of the schedule is rounded on its own, so a row can be off by one cent."
  ]
}
```

The monthly payment is €342.05 and the interest comes to €1,418.51 in total. Each row of the table gives the year, the total paid, the interest, the principal repaid and the balance still owed.

## Good to know

- The rate is nominal: it is divided by 12 for monthly payments. This is not the APR (TAEG in France).
- Borrower's insurance is not included.
- Totals use the unrounded monthly payment, so a bank's totals may differ by a few cents.
- The result is a calculation, not a loan offer or advice.

## Frequently asked questions

### How much does a longer loan cost?

The monthly payment falls, but the interest rises. For €10,000 at 5%, 36 months gives €299.71 a month and €789.52 of interest; 60 months gives €188.71 a month and €1,322.74 of interest.

### What does an extra payment each month change?

It shortens the loan and reduces the interest. With €50 extra a month on €10,000 at 5% over 60 months, the loan ends 13 months earlier and the interest falls by €310.04. Any early repayment charges are not counted.

### What is the difference between the nominal rate and the APR (TAEG in France)?

The nominal rate is used to work out the interest. The APR (TAEG in France) adds compulsory costs, such as the arrangement fee and insurance where it is required. It is the nominal rate you should give to `loan`.

## Related tools

- [Mortgage payment calculator with down payment](mortgage-home-loan-monthly-payment.md): `mortgage`
- [Compound interest calculator with monthly contributions](compound-interest-savings-growth-monthly-deposits.md): `compound_interest`
- [Simple interest calculator: formula, total and per year](simple-interest-principal-only-earnings-calculator.md): `simple_interest`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
