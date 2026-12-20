---
title: "VAT calculator: add or remove VAT, net and gross"
description: "Adds or removes VAT: excluding tax, VAT and including tax, rounded to the cent. Example: €120 including tax at 20% gives €100 and €20 of VAT."
lang: en
---

[Français](../fr/outils/vat-calculer-tva-ht-ttc.md)

# VAT calculator: add or remove VAT, net and gross

`vat` adds VAT to an amount excluding tax or removes it from an amount including tax. The answer always gives the three values: excluding tax (HT), VAT and including tax (TTC). For example, €120 including tax at a 20% VAT rate gives €100 excluding tax and €20 of VAT. You choose the rate.

`vat` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `vat`?

- Prepare a quote or invoice line.
- Find the excluding-tax amount and the VAT on a till receipt.
- Check that excluding tax plus VAT gives the including-tax total after rounding.

## How do you run `vat` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset €1,250 excluding tax with 20% VAT, what is it including tax?
/toolset €59.90 including tax at 20%, what is the excluding-tax amount?
/toolset remove 5.5% VAT from €100 including tax
```

Or call this tool directly by its name:

```text
/toolset vat 1250 20 add
```

## Which parameters does `vat` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `amount` | number | Yes | The starting amount: excluding tax (HT) with `add`, including tax (TTC) with `remove`. |
| `vat_rate_percent` | number | Yes | The VAT rate, from 0 to 100: 20 means 20%, 5.5 means 5.5%. |
| `mode` | `add`, `remove` | Yes | The direction of the calculation: `add` adds VAT to an amount excluding tax, `remove` takes it out of an amount including tax. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `vat`

You ask: "How much is €1,250 excluding tax with 20% VAT?"

Parameters sent:

```json
{
  "amount": 1250,
  "vat_rate_percent": 20,
  "mode": "add"
}
```

Answer of the tool:

```json
{
  "operation": "vat",
  "result": {
    "net": 1250,
    "vat": 250,
    "gross": 1500
  },
  "assumptions": [
    "The given amount is net (HT)."
  ]
}
```

The VAT is €250 and the price including tax is €1,500. `net` is the amount excluding tax and `gross` the amount including tax.

## Good to know

- The tool does not choose the rate: it depends on the product, the service and the country.
- On an invoice with several lines, rounding line by line and rounding the total can differ by a cent.
- An amount with more than 2 decimal places is rounded before the calculation, and the tool warns you. Give a higher `decimals` value to avoid this.

## Frequently asked questions

### How do I work out the price excluding tax from the price including tax?

Divide the including-tax price by 1.20 for 20% VAT. €120 including tax gives €100 excluding tax. Taking 20% off €120 would give €96, which is wrong, because VAT is calculated on the amount excluding tax.

### What are the VAT rates in mainland France?

The standard rate is 20%. There are also rates of 10%, 5.5% and 2.1% for certain goods and services. Check on the French tax authority's website which one applies to your case.

## Related tools

- [Discount calculator: sale price after one or two discounts](discount-sale-price-markdown-calculator.md): `discount`
- [Percentage calculator: find the percent, part or total](percentage-percent-part-whole-calculator.md): `percentage`
- [Bill splitter: share a bill equally, with tax and tip](split-bill-equal-shares-expense-splitter.md): `split_bill`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-120-tools)
