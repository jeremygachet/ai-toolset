---
title: "Discount calculator: sale price after one or two discounts"
description: "Calculates a sale price and the saving made, with a second discount on the reduced price and extra tax if the starting price excludes tax."
lang: en
---

[Français](../fr/outils/discount-calculer-remise-prix-solde.md)

# Discount calculator: sale price after one or two discounts

`discount` calculates the price after a discount and the amount saved. For example, an item at €80 with 25% off costs €60, saving €20. The tool accepts a second discount, applied to the reduced price, and can add tax to a price that excludes tax.

`discount` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `discount`?

- Check a sale price, or the effect of a promo code added to a discount.
- Work out the price of a quote line with a trade discount.
- Compare two promotions that are presented in different ways.

## How do you run `discount` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset €80 with a 25% discount, what is the price?
/toolset €120 less 30%, then another 10% at the till
/toolset €100 excluding tax (HT) with a 20% discount and 20% VAT
```

Or call this tool directly by its name:

```text
/toolset discount 80 25
```

## Which parameters does `discount` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `original_price` | number | Yes | The price before the discount. |
| `discount_percent` | number | Yes | The discount, from 0 to 100: 25 means 25%. |
| `extra_discount_percent` | number | No | A second discount, from 0 to 100, applied to the price already reduced. |
| `tax_percent` | number | No | A tax added after the discounts, from 0 to 100. Do not give it if the price already includes tax (TTC). |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `discount`

You ask: "A coat at €120 is 30% off, with another 10% at the till. How much do I pay?"

Parameters sent:

```json
{
  "original_price": 120,
  "discount_percent": 30,
  "extra_discount_percent": 10
}
```

Answer of the tool:

```json
{
  "operation": "discount",
  "result": {
    "final_price": 75.6,
    "saving": 44.4,
    "price_after_first_discount": 84,
    "total_discount_percent": 37
  },
  "assumptions": [
    "The extra discount applies to the price already reduced."
  ]
}
```

You pay €75.60 and save €44.40. The price first drops to €84, then loses another 10%. The total discount is 37%.

## Good to know

- The tax is added on top: with a price shown including tax (TTC), it would be counted twice.
- When there is a tax, the saving shown is calculated before tax.
- Discounts are percentages. For a voucher worth a fixed amount in euros, subtract it after the calculation.

## Frequently asked questions

### Do 30% and then 10% off make 40%?

No, they make 37%. The second discount applies to the reduced price: €100 becomes €70, then €63. The order of the two discounts does not change the result, except for any rounding.

### What do 50% then an extra 20% off make?

60% off in total. An item at €100 goes down to €50, then to €40.

## Related tools

- [Percentage calculator: find the percent, part or total](percentage-percent-part-whole-calculator.md): `percentage`
- [VAT calculator: add or remove VAT, net and gross](vat-tax-inclusive-exclusive-converter.md): `vat`
- [Unit price comparison: cheapest price per kilo or litre](compare-unit-prices-best-value-per-kilo-litre.md): `compare_unit_prices`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
