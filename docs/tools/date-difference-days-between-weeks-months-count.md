---
title: "Count the days between two dates, with weekdays and weekends"
description: "Counts the days, weeks, months and years between two dates, with or without the last day, and separates weekdays from weekends."
lang: en
---

[Français](../fr/outils/date-difference-nombre-jours-entre-dates.md)

# Count the days between two dates, with weekdays and weekends

`date_difference` works out the gap between two dates: total days, complete weeks, and the duration in years, months and days. From 20 December 2026 to 14 July 2027 there are 206 days, which is 6 months and 24 days. The tool also gives the total with both dates included: here, 207 days.

`date_difference` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `date_difference`?

- Count the days left before a delivery, a departure or the end of a contract.
- Measure the length of a project or a stay, with or without the last day.
- Split the weekdays from the weekends in a period.

## How do you run `date_difference` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset how many days between 20 December 2026 and 14 July 2027?
/toolset how many months and days from 15 March 2024 to 20 December 2026?
```

Or call this tool directly by its name:

```text
/toolset date_difference 2026-12-20 2027-07-14
```

## Which parameters does `date_difference` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `start_date` | text | Yes | The first date, in the format YYYY-MM-DD. |
| `end_date` | text | Yes | The second date, in the format YYYY-MM-DD. If it is before the first date, the numbers stay positive and `direction` is `backward`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `date_difference`

You ask: "How many days are there between 20 December 2026 and 14 July 2027?"

Parameters sent:

```json
{
  "start_date": "2026-12-20",
  "end_date": "2027-07-14"
}
```

Answer of the tool:

```json
{
  "operation": "date_difference",
  "result": {
    "direction": "forward",
    "total_days": 206,
    "total_days_inclusive": 207,
    "years": 0,
    "months": 6,
    "days": 24,
    "full_weeks": 29,
    "weekdays": 147,
    "weekend_days": 59
  },
  "assumptions": [
    "total_days, weekdays and weekend_days count the earlier date and not the later one; total_days_inclusive counts both.",
    "weekend_days are Saturdays and Sundays. Public holidays are not taken into account."
  ]
}
```

There are 206 days between them, or 207 counting both dates. That is 6 months and 24 days, of which 147 are weekdays.

## Good to know

- `total_days`, `weekdays` and `weekend_days` count the first date but not the last. `total_days_inclusive` counts both.
- Public holidays are not removed from the weekdays.
- Times are not taken into account: for a gap in hours and minutes, use `duration_between`.

## Frequently asked questions

### Should I count the first and the last day?

It depends on what you are measuring. From 20 to 25 December there are 5 nights (`total_days`), but 6 days of presence (`total_days_inclusive`). The tool gives both numbers so you can choose the right one.

### How many months are there between two dates?

Look at `years`, `months` and `days` in the answer. From 15 March 2024 to 20 December 2026, the tool finds 2 years, 9 months and 5 days, which is 33 full months and 5 days.

## Related tools

- [Count working days between two dates, minus public holidays](count-working-days-business-days-public-holidays.md): `count_working_days`
- [Calculate the time between two times, even across two days](duration-between-hours-elapsed-overnight-clock-change.md): `duration_between`
- [Add days or months to a date, calculate a deadline](add-to-date-days-months-deadline-expiry.md): `add_to_date`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
