---
title: "Calculate exact age from a date of birth, and next birthday"
description: "Gives the age in years, months and days on the date you choose, the number of days lived, the weekday of birth and the time until the next birthday."
lang: en
---

[Français](../fr/outils/calculate-age-age-exact-date-naissance.md)

# Calculate exact age from a date of birth, and next birthday

`calculate_age` works out a person's exact age on a given date, in years, months and days. A person born on 17 June 1984 is 42 years, 6 months and 3 days old on 20 December 2026. The tool also gives the total number of days lived, the weekday of birth and the date of the next birthday.

`calculate_age` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `calculate_age`?

- Check a person's age on the date of an enrolment, an exam or a departure.
- Work out the exact length of service of an employee, a company or a piece of equipment from its start date.
- Find out which weekday someone was born on, and how many days remain before their birthday.

## How do you run `calculate_age` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what age is a person born on 17 June 1984 on 20 December 2026?
/toolset born on 3 September 1958, how old will they be on 1 January 2027?
```

Or call this tool directly by its name:

```text
/toolset calculate_age 1984-06-17 2026-12-20
```

## Which parameters does `calculate_age` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `birth_date` | text | Yes | The date of birth, in the format YYYY-MM-DD. |
| `as_of_date` | text | Yes | The date on which to calculate the age, in the format YYYY-MM-DD. It cannot be before the date of birth. For today's age, Claude uses today's date. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `calculate_age`

You ask: "What age is a person born on 17 June 1984 on 20 December 2026?"

Parameters sent:

```json
{
  "birth_date": "1984-06-17",
  "as_of_date": "2026-12-20"
}
```

Answer of the tool:

```json
{
  "operation": "calculate_age",
  "result": {
    "years": 42,
    "months": 6,
    "days": 3,
    "total_days": 15526,
    "birth_weekday": "Sunday",
    "next_birthday": "2027-06-17",
    "days_until_next_birthday": 179
  }
}
```

This person, born on a Sunday, is 42 years, 6 months and 3 days old. Their next birthday is 17 June 2027, in 179 days.

## Good to know

- For a birth on 29 February, the birthday is set to 28 February in non-leap years. Some official rules choose a different date.
- If the date asked for is the birthday itself, the next birthday given is the one in the following year.

## Frequently asked questions

### How old is someone born on 29 February?

The same age as anyone else: only the date of the birthday changes. `calculate_age` places it on 28 February in ordinary years. A person born on 29 February 2000 is therefore 26 years old from 28 February 2026.

### How can I find the weekday I was born on?

Give your date of birth to `calculate_age`: the `birth_weekday` field gives the day, in English. For 17 June 1984, it returns `Sunday`.

### How do I calculate length of service in years and months?

Use the hiring date as `birth_date` and the date you want as `as_of_date`. The `years`, `months` and `days` fields give the calendar length of service, without allowing for absences or the rules of a French collective agreement (convention collective).

## Related tools

- [Count the days between two dates, with weekdays and weekends](date-difference-days-between-weeks-months-count.md): `date_difference`
- [Add days or months to a date, calculate a deadline](add-to-date-days-months-deadline-expiry.md): `add_to_date`
- [Describe a time gap in words, such as "in 15 days"](relative-time-how-long-ago-phrase.md): `relative_time`

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
