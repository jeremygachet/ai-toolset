---
title: "Add days or months to a date, calculate a deadline"
description: "Find the date 30 days ahead, 3 months ahead or 6 weeks back, with the weekday. Month ends and leap years are handled."
lang: en
---

[Français](../fr/outils/add-to-date-ajouter-jours-mois-echeance.md)

# Add days or months to a date, calculate a deadline

`add_to_date` adds or subtracts years, months, weeks or days from a date, and gives the resulting date with its weekday. For example, 20 December 2026 plus 30 days gives Tuesday 19 January 2027. If the target month is too short, the tool uses its last day and says so.

`add_to_date` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `add_to_date`?

- Work out the payment due date of an invoice 30 or 45 days after it is issued.
- Find the end date of a contract, warranty or subscription that lasts several months.
- Look back in time, for example to set a reminder six weeks before an event.

## How do you run `add_to_date` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what day will it be 30 days after 20 December 2026?
/toolset add 6 months to 15 September 2026
/toolset what date falls 6 weeks before 20 December 2026?
```

Or call this tool directly by its name:

```text
/toolset add_to_date 2026-12-20 days=30
```

## Which parameters does `add_to_date` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `start_date` | text | Yes | The start date, in the format YYYY-MM-DD. |
| `years` | whole number | No | The number of years to add. A negative number subtracts them. |
| `months` | whole number | No | The number of months to add. A negative number subtracts them. |
| `weeks` | whole number | No | The number of weeks to add. A negative number subtracts them. |
| `days` | whole number | No | The number of days to add. A negative number subtracts them. At least one value among `years`, `months`, `weeks` and `days` is required. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `add_to_date`

You ask: "What is 30 November 2026 plus 3 months?"

Parameters sent:

```json
{
  "start_date": "2026-11-30",
  "months": 3
}
```

Answer of the tool:

```json
{
  "operation": "add_to_date",
  "result": {
    "date": "2027-02-28",
    "weekday": "Sunday",
    "days_moved": 90
  },
  "assumptions": [
    "The month reached has no day 30, so its last day is used."
  ]
}
```

February 2027 has no 30th, so the tool uses its last day, Sunday 28 February 2027, which is 90 days later.

## Good to know

- Days added are calendar days, with Saturdays, Sundays and public holidays included. To count working days, use `count_working_days`.
- Years and months are added first, then weeks and days.
- The tool does a calendar calculation. It does not apply the rules of a legal deadline or a contract.

## Frequently asked questions

### What is the difference between adding 1 month and adding 30 days?

A month keeps the same day number, whereas 30 days always moves forward by 30 days. From 1 December 2026, 2 months leads to 1 February 2027, which is 62 days later, not 60.

### What is 31 January plus one month?

28 February, or 29 in leap years. As February has no 31st, `add_to_date` picks its last day and mentions it in its answer.

## Related tools

- [Count the days between two dates, with weekdays and weekends](date-difference-days-between-weeks-months-count.md): `date_difference`
- [Count working days between two dates, minus public holidays](count-working-days-business-days-public-holidays.md): `count_working_days`
- [Find the ISO 8601 week number of a date](iso-week-info-quarter-day-of-year-number.md): `iso_week_info`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
