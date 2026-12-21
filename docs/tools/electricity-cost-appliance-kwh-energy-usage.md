---
title: "Appliance electricity cost calculator: watts, hours and kWh"
description: "Converts watts and hours of use into kWh and cost per month and per year, using the price per kWh on your contract. Example: a 1,500 W heater."
lang: en
---

[Français](../fr/outils/electricity-cost-consommation-electrique-appareil-kwh.md)

# Appliance electricity cost calculator: watts, hours and kWh

`electricity_cost` calculates an appliance's energy use in kWh and its cost, from its power, its hours of use and the price per kWh. For example, 1,000 W for 1 hour a day, 30 days a month, uses 30 kWh a month, or €7.50 at €0.25 per kWh.

`electricity_cost` is a tool of [Toolset](../toolset.md), in the [Money, loans and savings](../toolset.md#money-loans-and-savings) family. It runs on your computer, in Claude Code.

## When should you use `electricity_cost`?

- Estimate the cost of a heater, a screen or a server.
- Compare your current appliance with a model that uses less energy.
- Measure the cost of an appliance that stays plugged in day and night.

## How do you run `electricity_cost` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset cost of a 1500 W heater, 2 hours a day, 30 days a month, at €0.25/kWh
/toolset how much does a 10 W internet box left on round the clock, 30 days a month, cost per year at €0.25 per kWh?
```

Or call this tool directly by its name:

```text
/toolset electricity_cost 1000 1 30 0.25
```

## Which parameters does `electricity_cost` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `watts` | number | Yes | The power of the appliance in watts, shown on its label. 1 kW is 1,000 W. |
| `hours_per_day` | number | Yes | The hours of use per day, up to 24. A fraction is allowed: 0.5 for 30 minutes. |
| `days_per_month` | number | Yes | The days of use per month, up to 31. |
| `rate_per_kwh` | number | Yes | The price of one kWh, in your currency. It is written on your bill or contract. |
| `decimals` | whole number | No | The number of decimal places for amounts, from 0 to 6. Default: 2. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `electricity_cost`

You ask: "How much does a 1,500 W heater cost when it is on for 2 hours a day, 30 days a month, at €0.25 per kWh?"

Parameters sent:

```json
{
  "watts": 1500,
  "hours_per_day": 2,
  "days_per_month": 30,
  "rate_per_kwh": 0.25
}
```

Answer of the tool:

```json
{
  "operation": "electricity_cost",
  "result": {
    "kwh_per_month": 90,
    "kwh_per_year": 1080,
    "cost_per_month": 22.5,
    "cost_per_year": 270,
    "cost_per_day_of_use": 0.75
  },
  "assumptions": [
    "A year is 12 times the given month. The fixed part of the bill is not included."
  ]
}
```

The heater uses 90 kWh a month and costs €22.50 a month, or €0.75 per day of use. The yearly figure, €270, assumes the same use for 12 months.

## Good to know

- A year counts as 12 times the month given. For heating used for 5 months, multiply the monthly cost by 5 instead.
- The standing charge is not included, and the price per kWh is the same at any time of day.
- Many appliances do not run at full power all the time, such as a fridge: the real cost is then lower.

## Frequently asked questions

### How do I convert watts into kWh?

Multiply the watts by the number of hours, then divide by 1,000. A 1,500 W appliance on for 2 hours uses 3 kWh.

### How much does a 10 W appliance cost when left on all the time?

€21.60 a year at €0.25 per kWh, for 86.4 kWh. The calculation counts 12 months of 30 days. Replace €0.25 with the price on your contract.

## Related tools

- [Fuel cost calculator for a road trip](fuel-cost-road-trip-petrol-budget.md): `fuel_cost`
- [Convert units: km, kg, litres, °C and GB in Claude Code](convert-unit-length-weight-temperature-bytes.md): `convert_unit`
- [Percentage change calculator: increase or decrease](percentage-change-increase-decrease-percent-calculator.md): `percentage_change`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
