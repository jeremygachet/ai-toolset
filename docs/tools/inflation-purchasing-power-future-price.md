---
title: "Inflation calculator: future price and purchasing power"
description: "Estimates a future price and the loss of purchasing power of a sum at an annual inflation rate you choose. Example: €1,000, 3%, 10 years."
lang: en
---

[Français](../fr/outils/inflation-pouvoir-achat-prix-futur.md)

# Inflation calculator: future price and purchasing power

`inflation` calculates two things from an assumed annual rate: what the same purchases will cost later, and what a sum kept without interest will buy. For example, with 3% inflation over 10 years, €1,000 of goods will cost €1,343.92, and €1,000 kept aside will buy the equivalent of €744.09 today.

`inflation` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `inflation`?

- Forecast the cost of a purchase or contract several years ahead.
- Show what a sum loses when it is left without interest.
- Add an assumption of rising prices to a multi-year budget.

## How do you run `inflation` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what will a €1,000 purchase cost in 10 years with 3% inflation?
/toolset what will €1,000 be worth in 20 years at 2% inflation a year?
```

Or call this tool directly by its name:

```text
/toolset inflation 1000 3 10
```

## Which parameters does `inflation` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `amount` | number | Yes | The price or sum today. |
| `annual_inflation_percent` | number | Yes | The assumed inflation per year: 3 means 3%. From -50 to 200; a negative value is a fall in prices. |
| `years` | number | Yes | The number of years, up to 150. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `inflation`

You ask: "With 2% inflation a year, what do €1,000 become in 20 years?"

Parameters sent:

```json
{
  "amount": 1000,
  "annual_inflation_percent": 2,
  "years": 20
}
```

Answer of the tool:

```json
{
  "operation": "inflation",
  "result": {
    "future_cost": 1485.95,
    "purchasing_power": 672.97,
    "cumulative_inflation_percent": 48.59
  },
  "assumptions": [
    "future_cost is what the same goods cost at the end; purchasing_power is what the amount is then worth in today's money. The rate is the same every year."
  ]
}
```

A basket costing €1,000 will cost €1,485.95. A sum of €1,000 kept as it is will buy only the equivalent of €672.97 today.

## Good to know

- The rate is an assumption you provide: the tool holds no official statistics and does not forecast inflation.
- The rate is the same every year. To compare past years, use the price indices published by Insee, the French national statistics office.

## Frequently asked questions

### Why does 3% inflation over 10 years add up to more than 30%?

Because each rise applies to a price that has already gone up. After 10 years, the cumulative rise is 34.39%.

### What is the difference between the future price and purchasing power?

The future price starts from a purchase and says how much it will cost. Purchasing power starts from a sum and says what it will still buy. With 2% over 10 years, a €100 purchase costs €121.90, and €100 kept aside is worth €82.03 today.

## Related tools

- [Compound interest calculator with monthly contributions](compound-interest-savings-growth-monthly-deposits.md): `compound_interest`
- [CAGR calculator: compound annual growth rate between two values](cagr-compound-annual-growth-rate.md): `cagr`
- [Percentage change calculator: increase or decrease](percentage-change-increase-decrease-percent-calculator.md): `percentage_change`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
