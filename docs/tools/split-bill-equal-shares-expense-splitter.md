---
title: "Bill splitter: share a bill equally, with tax and tip"
description: "Divides a bill between 1 and 200 people, with fees, tax or tip added, and rounds each share to €1 or €0.50 to make paying simpler."
lang: en
---

[Français](../fr/outils/split-bill-partager-addition-parts-egales.md)

# Bill splitter: share a bill equally, with tax and tip

`split_bill` splits a bill into equal shares and says how much each person owes. For example, €126 between 4 people makes €31.50 each. The tool can add fees, tax or a tip, and round each share. It flags the gap when the shares do not divide exactly.

`split_bill` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `split_bill`?

- Share a meal, a rental or a joint gift.
- Add a delivery charge to a group order.
- Ask everyone for a round amount and know the total collected.

## How do you run `split_bill` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset split €126 between 4 people
/toolset €90 of food and €6 delivery to split between 3
/toolset split €126 between 5, rounding up to the next euro
```

Or call this tool directly by its name:

```text
/toolset split_bill 100 4
```

## Which parameters does `split_bill` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `subtotal` | number | Yes | The amount to split, before any additions. |
| `people` | whole number | Yes | The number of people, from 1 to 200. |
| `tax_percent` | number | No | A tax to add to the amount, from 0 to 100. Default: 0. Do not give it if the amount already includes tax. |
| `tip_percent` | number | No | A tip calculated on the amount excluding tax, from 0 to 200. Default: 0. |
| `extra_fee` | number | No | Fees for the whole bill, as an amount, for example a delivery charge. |
| `round_per_person` | `none`, `up_to_whole`, `up_to_half` | No | Rounding of each share: `none` no rounding, `up_to_whole` up to the next whole amount, `up_to_half` up to the next half (33.33 becomes 33.50). Default: `none`. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `split_bill`

You ask: "Split €126 between 5 people, rounding up to the next euro."

Parameters sent:

```json
{
  "subtotal": 126,
  "people": 5,
  "round_per_person": "up_to_whole"
}
```

Answer of the tool:

```json
{
  "operation": "split_bill",
  "result": {
    "total": 126,
    "per_person": 26,
    "collected": 130,
    "rounding": 4
  },
  "warnings": [
    "5 equal shares come to 4 more than the total."
  ]
}
```

Each person pays €26. You collect €130, which is €4 more than the bill.

## Good to know

- All shares are equal: the tool does not count what each person ordered.
- Tax and tip are added on top of the amount given. Do not give them if they are already on the bill.

## Frequently asked questions

### Why doesn't €100 split 3 ways come out evenly?

Because 100 / 3 has no exact value to the cent. Three shares of €33.33 make €99.99, and the tool flags the missing cent. One person then pays €33.34.

### How do I split an expense in unequal shares?

Use `simplify_or_split_ratio` for two people: €1,500 in a 2:3 ratio gives €600 and €900. `split_bill` only makes equal shares.

## Related tools

- [Tip calculator: gratuity and each person's share](tip-gratuity-calculator-restaurant-bill.md): `tip`
- [Ratio calculator: simplify a ratio or split a total](simplify-or-split-ratio-reduce-and-divide-amount.md): `simplify_or_split_ratio`
- [Fuel cost calculator for a road trip](fuel-cost-road-trip-petrol-budget.md): `fuel_cost`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
