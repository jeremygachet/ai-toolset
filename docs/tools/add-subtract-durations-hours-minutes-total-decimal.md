---
title: "Add hours and minutes: total and decimal hours"
description: "Adds up several durations, removes breaks and gives the total in hours, minutes, seconds and decimal hours, even beyond 24 hours."
lang: en
---

[Français](../fr/outils/add-subtract-durations-additionner-heures-minutes.md)

# Add hours and minutes: total and decimal hours

`add_subtract_durations` adds and subtracts durations in hours, minutes and seconds. For example, 7:30 plus 8:15, minus 45 minutes of break, gives 15 hours. The total is also written in seconds and in decimal hours. It can exceed 24 hours, which suits a working week.

`add_subtract_durations` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `add_subtract_durations`?

- Add up the hours of a week and remove the breaks.
- Add together the lengths of tracks, videos or episodes.
- Convert hours and minutes to decimal hours for a spreadsheet or an invoice.

## How do you run `add_subtract_durations` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset add 7:30, 8:15, 7:45, 8:00 and 6:30
/toolset 7:30 plus 8:15 minus 45 minutes of break, how much is that?
/toolset convert 7:45 to decimal hours
```

Or call this tool directly by its name:

```text
/toolset add_subtract_durations + 07:30:00 + 08:15:00 - 00:45:00
```

## Which parameters does `add_subtract_durations` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `entries` | list: `op` `add`, `subtract` ; `duration` text | Yes | The list of durations. For each one, `op` is `add` to add time or `subtract` to remove it, and `duration` is written HH:MM:SS, such as `07:30:00`. Hours can exceed 23. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `add_subtract_durations`

You ask: "7:30 plus 8:15 minus 45 minutes of break, how much is that?"

Parameters sent:

```json
{
  "entries": [
    {
      "op": "add",
      "duration": "07:30:00"
    },
    {
      "op": "add",
      "duration": "08:15:00"
    },
    {
      "op": "subtract",
      "duration": "00:45:00"
    }
  ]
}
```

Answer of the tool:

```json
{
  "operation": "add_subtract_durations",
  "result": {
    "total": "15:00:00",
    "total_seconds": 54000,
    "total_hours": 15
  }
}
```

The total is 15 hours, or 54,000 seconds.

## Good to know

- Minutes and seconds run from 00 to 59. For 90 minutes, use `01:30:00`.
- Fractions of a second are not accepted.
- The total can be negative if you subtract more than you add. It then carries a minus sign.

## Frequently asked questions

### How do I convert 7:45 into decimal hours?

7:45 is 7.75 hours, because 45 minutes divided by 60 gives 0.75. The tool writes this value in `total_hours`, even with a single duration.

### Why does my spreadsheet show 14:00 instead of 38:00?

Because a standard time format starts again at zero after 24 hours: 38 hours then display as 14:00. `add_subtract_durations` keeps the whole total, for example `38:00:00` for a five-day week.

## Related tools

- [Calculate the time between two times, even across two days](duration-between-hours-elapsed-overnight-clock-change.md): `duration_between`
- [Convert units: km, kg, litres, °C and GB in Claude Code](convert-unit-length-weight-temperature-bytes.md): `convert_unit`
- [Weighted average calculator, with grades and coefficients](weighted-average-grade-coefficient-calculator.md): `weighted_average`

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
