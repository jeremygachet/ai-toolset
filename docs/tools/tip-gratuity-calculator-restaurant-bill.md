---
title: "Tip calculator: gratuity and each person's share"
description: "Calculates the tip, total and each person's share, with rounding to the whole euro and extra tax for US bills shown before tax."
lang: en
---

[Français](../fr/outils/tip-calculer-pourboire-par-personne.md)

# Tip calculator: gratuity and each person's share

`tip` calculates a tip as a percentage of the bill, plus the total and each person's share. For example, a 20% tip on €50 is €10, making €60 in all. The tool can round each share to a whole amount: the tip then takes the difference.

`tip` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `tip`?

- Pay a bill in the US or Canada, where tax is often added to the price shown.
- Round each share and see the tip actually left.
- Compare several percentages before paying.

## How do you run `tip` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset 10% tip on €84 for 4 people
/toolset 18% tip on $100 before tax, with 8% tax
```

Or call this tool directly by its name:

```text
/toolset tip 50 20
```

## Which parameters does `tip` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `bill_amount` | number | Yes | The amount of the bill, excluding tax if you give `tax_percent`. |
| `tip_percent` | number | Yes | The tip, from 0 to 200: 10 means 10%. |
| `people` | whole number | No | The number of people, from 1 to 200. Default: 1. |
| `tax_percent` | number | No | A tax to add to the bill, from 0 to 100. Do not give it if the bill already includes tax. |
| `tip_on_pre_tax` | `true` or `false` | No | `true` to calculate the tip on the amount before tax, `false` on the amount with tax. Only with `tax_percent`. Default: `true`. |
| `round_per_person` | `none`, `up_to_whole`, `nearest_whole` | No | Rounding of each share: `none` no rounding, `up_to_whole` up to the next whole amount, `nearest_whole` to the nearest whole amount. Default: `none`. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `tip`

You ask: "A bill of €84 for 4 people, 10% tip, rounding each share up to the next euro."

Parameters sent:

```json
{
  "bill_amount": 84,
  "tip_percent": 10,
  "people": 4,
  "round_per_person": "up_to_whole"
}
```

Answer of the tool:

```json
{
  "operation": "tip",
  "result": {
    "tip": 12,
    "total": 96,
    "per_person": 24,
    "tip_per_person": 3,
    "actual_tip_percent": 14.3
  },
  "assumptions": [
    "Each share is rounded to a whole amount, and the tip takes the difference."
  ]
}
```

Each person pays €24, for a total of €96. Without rounding, the share would be €23.10. The tip therefore rises from €8.40 to €12, or 14.3% of the bill.

## Good to know

- Tax is added on top of the amount given. Do not count it twice.
- Rounding to the nearest whole amount is refused if the shares no longer cover the bill.
- The shares are equal. Without rounding, their sum can differ from the total by a few cents, and the tool warns you.

## Frequently asked questions

### Should you leave a tip in France?

It is not compulsory. Prices shown in restaurants in France already include service and taxes. A tip remains a voluntary gesture.

### In the US, is the tip calculated before or after tax?

Both practices exist. On $100 with 8% tax, an 18% tip comes to $18 before tax and $19.44 after tax. The tool uses the amount before tax, unless you ask for the reverse.

## Related tools

- [Bill splitter: share a bill equally, with tax and tip](split-bill-equal-shares-expense-splitter.md): `split_bill`
- [Percentage calculator: find the percent, part or total](percentage-percent-part-whole-calculator.md): `percentage`
- [VAT calculator: add or remove VAT, net and gross](vat-tax-inclusive-exclusive-converter.md): `vat`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
