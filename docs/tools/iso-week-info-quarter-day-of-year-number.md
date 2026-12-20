---
title: "Find the ISO 8601 week number of a date"
description: "Gives the week number of a date as on French calendars, with its Monday and Sunday, the day of the year and the quarter."
lang: en
---

[Français](../fr/outils/iso-week-info-numero-semaine-trimestre.md)

# Find the ISO 8601 week number of a date

`iso_week_info` gives the week number of a date under the ISO 8601 standard, the one used on French calendars. 20 December 2026 is a Sunday in week 51, which runs from 14 to 20 December. The tool also gives the day of the year, the quarter and the number of weeks in the year.

`iso_week_info` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `iso_week_info`?

- Write a timetable or a report by week number.
- Find the Monday and Sunday of a week for a weekly report.
- Sort dates by quarter or by week-year.

## How do you run `iso_week_info` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what is the week number of 20 December 2026?
/toolset which week and which quarter is 15 March 2027 in?
```

Or call this tool directly by its name:

```text
/toolset iso_week_info 2026-12-20
```

## Which parameters does `iso_week_info` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `date` | text | Yes | The date to place, in the format YYYY-MM-DD. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `iso_week_info`

You ask: "Which week does 1 January 2027 fall in?"

Parameters sent:

```json
{
  "date": "2027-01-01"
}
```

Answer of the tool:

```json
{
  "operation": "iso_week_info",
  "result": {
    "week": 53,
    "week_year": 2026,
    "weekday": "Friday",
    "week_start": "2026-12-28",
    "week_end": "2027-01-03",
    "weeks_in_week_year": 53,
    "day_of_year": 1,
    "days_in_year": 365,
    "quarter": 1
  },
  "assumptions": [
    "ISO weeks, as used in France: they start on Monday, and week 1 holds the first Thursday of the year. US week numbers differ."
  ]
}
```

Friday 1 January 2027 belongs to week 53 of 2026, which runs from Monday 28 December to Sunday 3 January.

## Good to know

- Weeks start on Monday. The numbers used in the United States follow another rule and can differ.
- The week-year (`week_year`) can differ from the year of the date around 1 January. Keep both together when you note a week.
- The tool starts from a date. It does not look up the dates of a week number directly.

## Frequently asked questions

### Why can 1 January be in week 53?

Because week 1 is the week that contains the first Thursday of the year. If 1 January falls on a Friday, Saturday or Sunday, it still belongs to the last week of the previous year.

### Does 2026 have 52 or 53 weeks?

2026 has 53 weeks: the last one runs from 28 December 2026 to 3 January 2027. 2027 has 52. The `weeks_in_week_year` field gives this number for any year.

## Related tools

- [Convert a date to ISO 8601 and a Unix timestamp](format-datetime-iso-8601-unix-timestamp.md): `format_datetime`
- [Count the days between two dates, with weekdays and weekends](date-difference-days-between-weeks-months-count.md): `date_difference`
- [Count working days between two dates, minus public holidays](count-working-days-business-days-public-holidays.md): `count_working_days`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
