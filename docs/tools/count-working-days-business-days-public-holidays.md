---
title: "Count working days between two dates, minus public holidays"
description: "Counts working days, removing your days off and listed public holidays. Works for a Monday to Friday week or a Monday to Saturday week."
lang: en
---

[Français](../fr/outils/count-working-days-jours-ouvres-feries.md)

# Count working days between two dates, minus public holidays

`count_working_days` counts the working days between two dates. You choose the weekly days off and the public holidays to remove. In December 2026, with Saturday and Sunday off and 25 December as a public holiday, it finds 22 working days. If only Sunday is a day off, it finds 26.

`count_working_days` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `count_working_days`?

- Plan a timetable, a workload or the number of days to bill for the month.
- Count days of leave in working days, or in Monday to Saturday working days (jours ouvrables).
- Estimate a delivery time expressed in working days.

## How do you run `count_working_days` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset how many working days in December 2026, with 25 December 2026 a holiday?
/toolset working days from 1 May 2026 to 31 May 2026 inclusive, without weekends or the 1st, 8th, 14th and 25th of May
/toolset Monday to Saturday working days (jours ouvrables) from 1 December 2026 to 31 December 2026 inclusive, Sunday off, 25 December 2026 a public holiday
```

Or call this tool directly by its name:

```text
/toolset count_working_days 2026-12-01 2026-12-31 true saturday,sunday 2026-12-25
```

## Which parameters does `count_working_days` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `start_date` | text | Yes | The first day of the period, in the format YYYY-MM-DD. It is always counted. |
| `end_date` | text | Yes | The last day of the period, in the format YYYY-MM-DD. It cannot be before the first day. |
| `include_end_date` | `true` or `false` | Yes | `true` to count the last day too, `false` to leave it out. |
| `weekend_days` | list: `sunday`, `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday` | Yes | The weekly days off, in English: `saturday` and `sunday` for working days, `sunday` alone for Monday to Saturday working days (jours ouvrables). |
| `holidays` | list: text | Yes | The public holidays to remove, in the format YYYY-MM-DD. Give `[]` if there are none. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `count_working_days`

You ask: "How many working days are there in December 2026, with 25 December 2026 a public holiday?"

Parameters sent:

```json
{
  "start_date": "2026-12-01",
  "end_date": "2026-12-31",
  "include_end_date": true,
  "weekend_days": [
    "saturday",
    "sunday"
  ],
  "holidays": [
    "2026-12-25"
  ]
}
```

Answer of the tool:

```json
{
  "operation": "count_working_days",
  "result": {
    "working_days": 22,
    "calendar_days": 31,
    "weekend_days": 8,
    "holidays_left_out": [
      "2026-12-25"
    ]
  },
  "assumptions": [
    "The start date is counted, and the end date is counted too.",
    "Only the holidays given are left out; none are built in."
  ]
}
```

December 2026 has 31 days. Without the 8 weekend days and Friday 25 December, 22 working days remain.

## Good to know

- The tool has no list of public holidays. Check the dates you give, or that Claude suggests, especially for Alsace-Moselle, the French overseas departments or another country.
- A public holiday that falls on a day off, or outside the period, changes nothing; the tool points this out.
- Half-days and bridge days (ponts) are not covered. For a bridge day, add its date to `holidays`.

## Frequently asked questions

### What is the difference between jours ouvrés and jours ouvrables?

In France, jours ouvrés are the days actually worked, most often Monday to Friday. Jours ouvrables are all the days that may legally be worked, generally Monday to Saturday. In both cases, unworked public holidays are removed.

### How many working days are there in May 2026 in France?

There are 17, Monday to Friday, if you remove 1, 8, 14 and 25 May. There are 18 if Whit Monday (lundi de Pentecôte), 25 May, is a working day in your company.

### How do I count working days if I do not work on Wednesdays?

Set Wednesday as a day off, along with Saturday and Sunday. In `weekend_days`, this gives `wednesday`, `saturday` and `sunday`.

## Related tools

- [Count the days between two dates, with weekdays and weekends](date-difference-days-between-weeks-months-count.md): `date_difference`
- [Add days or months to a date, calculate a deadline](add-to-date-days-months-deadline-expiry.md): `add_to_date`
- [Find the ISO 8601 week number of a date](iso-week-info-quarter-day-of-year-number.md): `iso_week_info`

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
