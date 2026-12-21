---
title: "Fuel cost calculator for a road trip"
description: "Estimates the litres and fuel budget for a journey from distance, fuel use per 100 km and price per litre, one way or return."
lang: en
---

[Français](../fr/outils/fuel-cost-cout-carburant-trajet-voiture.md)

# Fuel cost calculator for a road trip

`fuel_cost` calculates the fuel a trip needs and what it costs. For example, 100 km in a car using 6 litres per 100 km, with fuel at €1.80 a litre, costs €10.80. The tool also gives the cost per kilometre, handles a return trip and accepts miles and gallons.

`fuel_cost` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `fuel_cost`?

- Plan the budget for a trip or a business journey.
- Split the fuel for a lift share.
- Plan the cost of a journey abroad, in miles and gallons.

## How do you run `fuel_cost` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset fuel for 465 km, 6.5 litres per 100 km, €1.75 a litre, one way
/toolset return cost of 465 km at 6.5 litres per 100 km and €1.75 a litre
```

Or call this tool directly by its name:

```text
/toolset fuel_cost 100 km 6 l_per_100km 1.8 per_liter
```

## Which parameters does `fuel_cost` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `distance` | number | Yes | The distance one way. |
| `distance_unit` | `km`, `mi` | Yes | The unit of distance: `km` for kilometres, `mi` for miles. |
| `efficiency` | number | Yes | The vehicle's fuel use, in the unit of `efficiency_unit`. |
| `efficiency_unit` | `l_per_100km`, `km_per_l`, `mpg_us`, `mpg_uk` | Yes | The unit of fuel use: `l_per_100km` litres per 100 km, `km_per_l` kilometres per litre, `mpg_us` US miles per gallon, `mpg_uk` UK miles per gallon. |
| `fuel_price` | number | Yes | The price of fuel, in your currency. |
| `fuel_price_unit` | `per_liter`, `per_gallon_us` | Yes | What the price covers: `per_liter` for one litre, `per_gallon_us` for a US gallon. |
| `round_trip` | `true` or `false` | No | `true` to count the distance twice, out and back. Default: `false`. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. The cost per kilometre always has at least 4. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `fuel_cost`

You ask: "What does the return trip to a city 465 km away cost, at 6.5 litres per 100 km and €1.75 a litre?"

Parameters sent:

```json
{
  "distance": 465,
  "distance_unit": "km",
  "efficiency": 6.5,
  "efficiency_unit": "l_per_100km",
  "fuel_price": 1.75,
  "fuel_price_unit": "per_liter",
  "round_trip": true
}
```

Answer of the tool:

```json
{
  "operation": "fuel_cost",
  "result": {
    "total_cost": 105.79,
    "liters": 60.45,
    "total_distance_km": 930,
    "cost_per_km": 0.1138
  },
  "assumptions": [
    "The distance is counted twice, for the way there and back."
  ]
}
```

The return trip is 930 km. It takes 60.45 litres, or €105.79 of fuel.

## Good to know

- Only fuel is counted: not tolls, wear and tear or insurance.
- Fuel use is assumed constant. It changes with speed, load and traffic.
- The tool does not work out the distance between two towns: give it.

## Frequently asked questions

### How do I work out a trip's fuel use in litres?

Multiply the distance by the fuel use per 100 km, then divide by 100. For 465 km at 6.5 litres per 100 km, that is about 30.2 litres.

### How many litres per 100 km is 30 miles per gallon?

About 7.84 litres per 100 km using the US gallon, and 9.42 using the UK gallon. Check which one is used, because the UK gallon is larger.

## Related tools

- [Bill splitter: share a bill equally, with tax and tip](split-bill-equal-shares-expense-splitter.md): `split_bill`
- [Appliance electricity cost calculator: watts, hours and kWh](electricity-cost-appliance-kwh-energy-usage.md): `electricity_cost`
- [Convert units: km, kg, litres, °C and GB in Claude Code](convert-unit-length-weight-temperature-bytes.md): `convert_unit`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
