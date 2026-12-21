---
title: "Unit price comparison: cheapest price per kilo or litre"
description: "Compares 2 to 50 products of different sizes: price by weight, volume, length or piece, the cheapest one and the percentage gap."
lang: en
---

[Français](../fr/outils/compare-unit-prices-comparer-prix-kilo-litre.md)

# Unit price comparison: cheapest price per kilo or litre

`compare_unit_prices` brings the prices of several products to the same quantity and identifies the cheapest. For example, 500 g at €2.50 works out at €0.50 per 100 g, and 1 kg at €4 works out at €0.40 per 100 g: the first costs 25% more. The units can differ, such as g and kg.

`compare_unit_prices` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `compare_unit_prices`?

- Compare a small and a large pack at the supermarket.
- Choose between several pack sizes from suppliers.
- Check whether a batch is really cheaper per piece.

## How do you run `compare_unit_prices` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset the cheapest: 500 g for €2.50 or 1 kg for €4?
/toolset compare a 75 cl bottle at €2.10 with a 2 l container at €5
/toolset 40 doses for €12 or 25 doses for €8.50?
```

Or call this tool directly by its name:

```text
/toolset compare_unit_prices €2.50 for 500 g, €4 for 1 kg
```

## Which parameters does `compare_unit_prices` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `items` | list: `name` text ; `price` number ; `quantity` number ; `unit` `mg`, `g`, `kg`, `oz`, `lb`, `ml`, `l`, `fl_oz_us`, `gal_us`, `pcs`, `dozen`, `cm`, `m`, `ft` | Yes | The products to compare, from 2 to 50. For each one, `name` is the name, `price` the price of the whole quantity, `quantity` the quantity and `unit` the unit. The units, with what they mean: `oz` ounce, `lb` pound, `fl_oz_us` US fluid ounce, `gal_us` US gallon, `pcs` piece, `dozen` dozen, `ft` foot. |
| `decimals` | whole number | No | The number of decimal places for prices, from 0 to 6. Default: 2. A price below 1 keeps three useful figures, such as 0.333. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `compare_unit_prices`

You ask: "Which oil is cheaper: 75 cl at €2.10 or 2 litres at €5?"

Parameters sent:

```json
{
  "items": [
    {
      "name": "Bouteille de 75 cl",
      "price": 2.1,
      "quantity": 750,
      "unit": "ml"
    },
    {
      "name": "Bidon de 2 l",
      "price": 5,
      "quantity": 2,
      "unit": "l"
    }
  ]
}
```

Answer of the tool:

```json
{
  "operation": "compare_unit_prices",
  "result": {
    "prices_per": "1 L",
    "best_item_numbers": [
      2
    ]
  },
  "assumptions": [
    "All prices are in the same currency."
  ],
  "untrusted_content": [
    {
      "number": 1,
      "name": "Bouteille de 75 cl",
      "unit_price": 2.8,
      "is_best": false,
      "percent_more_than_best": 12
    },
    {
      "number": 2,
      "name": "Bidon de 2 l",
      "unit_price": 2.5,
      "is_best": true,
      "percent_more_than_best": 0
    }
  ]
}
```

The container, item 2 in the list, is the cheapest: €2.50 a litre. The bottle works out at €2.80 a litre, which is 12% more.

## Good to know

- The products must be of the same type: a weight cannot be compared with a volume.
- All prices must be in the same currency and on the same basis, all including tax (TTC) or all excluding tax (HT).
- Weights are compared per 100 g: multiply by 10 for a price per kilo.
- The calculation does not take into account quality or what will be thrown away.

## Frequently asked questions

### How do I work out the price per kilo?

Divide the price by the weight in kilos. A 500 g pack at €2.50 works out at 2.50 / 0.5 = €5 per kilo.

### Is the larger pack always cheaper?

No, compare the price for an equal quantity. Six items for €3 work out at €0.50 each; a dozen at €5.40 is a better deal, but not at €6.60.

## Related tools

- [Discount calculator: sale price after one or two discounts](discount-sale-price-markdown-calculator.md): `discount`
- [Rule of three calculator: find the missing value](solve-proportion-rule-of-three-calculator.md): `solve_proportion`
- [Convert units: km, kg, litres, °C and GB in Claude Code](convert-unit-length-weight-temperature-bytes.md): `convert_unit`

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
