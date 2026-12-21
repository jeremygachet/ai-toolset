---
title: "Describe a time gap in words, such as \"in 15 days\""
description: "Turns the gap between two moments into a natural phrase, in French or another language, with the exact number of seconds next to it."
lang: en
---

[Français](../fr/outils/relative-time-ecart-temps-en-mots.md)

# Describe a time gap in words, such as "in 15 days"

`relative_time` describes in words the gap between two moments, such as "in 15 days" or "3 hours ago". Between 20 December 2026 and 4 January 2027, it answers "in 15 days". The text can be written in several languages, and the answer also contains the exact gap in seconds.

`relative_time` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `relative_time`?

- Write a notification, a reminder or a ticket update.
- Check the expected wording of an interface in several languages.
- Say simply how long ago a document was changed.

## How do you run `relative_time` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset today is 20 December 2026: say in words when 4 January 2027 falls
/toolset it is 16:30 on 18 December 2026 in Paris, express in French the gap with 14:00 the same day
```

Or call this tool directly by its name:

```text
/toolset relative_time 2027-01-04 2026-12-20 en
```

## Which parameters does `relative_time` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `target_datetime` | text | Yes | The moment to describe, in ISO 8601 format: a date alone, or a date with a time. |
| `reference_datetime` | text | Yes | The moment that counts as "now", in the same format. |
| `language` | text | Yes | The language code of the text, such as `fr`, `en` or `es`. |
| `time_zone` | text | No | The time zone, such as `Europe/Paris`. It is needed if a time has neither `Z` nor an offset, and refused if both have one. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `relative_time`

You ask: "We are on 20 December 2026: say in words when 4 January 2027 falls"

Parameters sent:

```json
{
  "target_datetime": "2027-01-04",
  "reference_datetime": "2026-12-20",
  "language": "en"
}
```

Answer of the tool:

```json
{
  "operation": "relative_time",
  "result": {
    "wording": "in 15 days",
    "direction": "future",
    "diff_seconds": 1296000,
    "breakdown": "15d"
  },
  "assumptions": [
    "Both values are dates alone, so whole days are counted, and time_zone changes nothing."
  ]
}
```

The phrase is "in 15 days". The exact gap is 1,296,000 seconds.

## Good to know

- The text is rounded to a single unit: 2 hours 30 minutes becomes "3 hours". The detail is in `breakdown`.
- From 30 days onward, the tool counts months of 30 days, then years of 365 days.
- It always writes a number: "in 1 day", never "tomorrow".

## Frequently asked questions

### Why do 18 months become "in 2 years"?

Because the phrase keeps only one unit and rounds it. From 20 December 2026 to 20 June 2028 there are 548 days, or about 1.5 years, rounded to 2. For a precise duration, use `date_difference`.

### How do I write "3 days ago" in another language?

Change the language code. For the same gap of 3 days, `fr` gives "il y a 3 jours" and `es` gives "hace 3 días".

## Related tools

- [Count the days between two dates, with weekdays and weekends](date-difference-days-between-weeks-months-count.md): `date_difference`
- [Calculate the time between two times, even across two days](duration-between-hours-elapsed-overnight-clock-change.md): `duration_between`
- [What time is it in Montreal, Tokyo or Réunion?](time-in-zones-world-clock-cities-now.md): `time_in_zones`

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
