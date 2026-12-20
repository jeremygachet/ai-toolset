---
title: "Convert units: km, kg, litres, °C and GB in Claude Code"
description: "Convert lengths, weights, volumes, areas, speeds, temperatures and bytes with an exact calculation, locally, directly in Claude Code."
lang: en
---

[Français](../fr/outils/convert-unit-convertir-unites-mesure.md)

# Convert units: km, kg, litres, °C and GB in Claude Code

`convert_unit` converts a value from one unit to another: length, weight, volume, area, speed, temperature or file size. The calculation is done by a program on your computer, not estimated by the model. For example, 1 mile gives 1.609344 km.

`convert_unit` is a tool of [Toolset](../toolset.md), in the [Units and screens](../toolset.md#units-and-screens) family. It runs on your computer, in Claude Code.

## When should you use `convert_unit`?

- Convert American or British measures to the metric system: miles, pounds, gallons, inches.
- Convert a temperature between Celsius, Fahrenheit and kelvin.
- Compare file sizes in MB, GB, MiB or GiB without confusing powers of 1,000 and 1,024.

## How do you run `convert_unit` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset convert 26.2 miles to kilometres
/toolset 350 °F, how many degrees Celsius is that?
/toolset how many MB in 1 GiB?
```

Or call this tool directly by its name:

```text
/toolset convert_unit length 1 mi km
```

## Which parameters does `convert_unit` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `category` | `length`, `weight`, `volume`, `area`, `speed`, `temperature`, `bytes` | Yes | The type of measure: length, weight, volume, area, speed, temperature or bytes. |
| `value` | number | Yes | The value to convert. |
| `from_unit` | text | Yes | The starting unit, for example `km`, `mi`, `kg`, `lb`, `l`, `gal_us`, `C`, `F`, `MB` or `MiB`. |
| `to_unit` | text | Yes | The target unit, in the same category. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `convert_unit`

You ask: "How many kilometres is 1 mile?"

Parameters sent:

```json
{
  "category": "length",
  "value": 1,
  "from_unit": "mi",
  "to_unit": "km"
}
```

Answer of the tool:

```json
{
  "operation": "convert_unit",
  "result": {
    "value": 1.609344,
    "unit": "km"
  }
}
```

One mile is exactly 1.609344 kilometres.

## Good to know

- `KB`, `MB` and `GB` are powers of 1,000; `KiB`, `MiB` and `GiB` are powers of 1,024.
- US gallons, pints and fluid ounces have `_us` in their name. The British gallon is written `gal_imp`.
- For a temperature, the tool converts a level, not a difference between two temperatures.

## Frequently asked questions

### What is the difference between a GB and a GiB?

A GB (`GB`) is 1,000,000,000 bytes. A GiB is 1,073,741,824 bytes, about 7.4% more. `convert_unit` tells the two apart and says so in its answer.

### What happens if I give an unknown unit?

The tool refuses the calculation and lists the units of the category. It never replaces one unit with another without saying so.

## Related tools

- [Convert a number to binary, decimal or hexadecimal](convert-number-base-binary-decimal-hexadecimal-octal.md): `convert_number_base`
- [Fuel cost calculator for a road trip](fuel-cost-road-trip-petrol-budget.md): `fuel_cost`
- [Unit price comparison: cheapest price per kilo or litre](compare-unit-prices-best-value-per-kilo-litre.md): `compare_unit_prices`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-120-tools)
