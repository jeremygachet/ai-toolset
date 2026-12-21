---
title: "Percentage calculator: find the percent, part or total"
description: "Find 15% of an amount, the percentage a part represents, or the original total. Give two values and the tool calculates the third."
lang: en
---

[Français](../fr/outils/percentage-calculer-pourcentage-montant-total.md)

# Percentage calculator: find the percent, part or total

`percentage` links three values: a percentage, a part and a total. Give it two of them and it calculates the third. For example, 15% of 240 is 36, 36 out of 240 is 15%, and 36 is 15% of 240. The answer also gives the total plus the part (276) and the total minus the part (204).

`percentage` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `percentage`?

- Calculate a commission, a deposit or a deduction on an amount.
- Work out what share of the budget or sales an item represents.
- Find a total from a known part, for example a price before discount.

## How do you run `percentage` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what is 15% of 240?
/toolset 45 out of 180 is what percentage?
/toolset €50 is 20% of what amount?
```

Or call this tool directly by its name:

```text
/toolset percentage percent 15 whole 240
```

## Which parameters does `percentage` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `percent` | number | No | The percentage: 15 means 15%. |
| `part` | number | No | The part, that is the amount that matches the percentage. |
| `whole` | number | No | The total the percentage applies to. It cannot be 0 when you are looking for the percentage. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `percentage`

You ask: "45 customers out of 180 answered. What percentage is that?"

Parameters sent:

```json
{
  "part": 45,
  "whole": 180
}
```

Answer of the tool:

```json
{
  "operation": "percentage",
  "result": {
    "percent": 25,
    "part": 45,
    "whole": 180,
    "whole_plus_part": 225,
    "whole_minus_part": 135
  }
}
```

45 customers out of 180 is 25%. The last two values are the total plus the part (225) and the total minus the part (135); they are mostly useful for prices.

## Good to know

- Exactly two of the three values are needed. With only one, or with all three, the tool refuses the calculation.
- The tool does not compare a before and an after: for a change, use `percentage_change`.

## Frequently asked questions

### How do I take 15% off an amount?

Calculate 15% of the amount, then subtract that part. For 240, the part is 36 and 204 is left. The tool gives this value directly in `whole_minus_part`.

### How do I find the original price after a discount?

Divide the price paid by the share that remains. After a 15% discount, 85% of the price remains: €68 paid corresponds to €80 originally. Ask: "68 is 85% of what amount?"

## Related tools

- [Percentage change calculator: increase or decrease](percentage-change-increase-decrease-percent-calculator.md): `percentage_change`
- [Discount calculator: sale price after one or two discounts](discount-sale-price-markdown-calculator.md): `discount`
- [VAT calculator: add or remove VAT, net and gross](vat-tax-inclusive-exclusive-converter.md): `vat`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
