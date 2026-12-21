---
title: "Calculate the time between two times, even across two days"
description: "Gives the real time elapsed between two dated moments, in hours and minutes, allowing for the switch to summer or winter time."
lang: en
---

[Français](../fr/outils/duration-between-calculer-heures-ecoulees.md)

# Calculate the time between two times, even across two days

`duration_between` works out the time elapsed between two exact moments, with date and time. From 22:15 on 18 December 2026 to 6:45 the next day, it finds 8 hours 30 minutes, or 8.5 hours. It allows for clock changes: in Paris, the night of 28 to 29 March 2026 lasts one hour less.

`duration_between` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `duration_between`?

- Count the hours of a night shift or a job that runs past midnight.
- Measure the length of an outage from its start to its end.
- Work out the travel time between two cities in different time zones.

## How do you run `duration_between` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset how long from 22:15 on 18 December 2026 to 06:45 the next day in Paris?
/toolset duration from 28 March 2026 at 22:00 to 29 March 2026 at 06:00, Paris time
/toolset length of an incident from 18 December 2026 at 08:45 to 18 December 2026 at 17:20, Paris time
```

Or call this tool directly by its name:

```text
/toolset duration_between 2026-12-18T22:15:00 2026-12-19T06:45:00 Europe/Paris
```

## Which parameters does `duration_between` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `start_datetime` | text | Yes | The start, in ISO 8601 format: `2026-12-18T22:15:00`, with an offset such as `+01:00`, or a `Z` if you know it. |
| `end_datetime` | text | Yes | The end, in the same format. The time is required for both values. |
| `time_zone` | text | No | The time zone, such as `Europe/Paris`. It is needed if either value has neither an offset nor a `Z`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `duration_between`

You ask: "I worked from 22:00 on 28 March 2026 to 06:00 on 29 March 2026 in Paris. How many hours is that?"

Parameters sent:

```json
{
  "start_datetime": "2026-03-28T22:00:00",
  "end_datetime": "2026-03-29T06:00:00",
  "time_zone": "Europe/Paris"
}
```

Answer of the tool:

```json
{
  "operation": "duration_between",
  "result": {
    "direction": "forward",
    "duration": "07:00:00",
    "total_seconds": 25200,
    "total_minutes": 420,
    "total_hours": 7,
    "total_days": 0.291667
  },
  "assumptions": [
    "This is the real time elapsed, clock changes included; a day is 24 hours. duration is hours:minutes:seconds."
  ]
}
```

The real duration is 7 hours, not 8: that night, the clock jumps straight from 2:00 to 3:00.

## Good to know

- The result is the real time elapsed. Breaks are not deducted; subtract them with `add_subtract_durations`.
- A time that does not exist, or that occurs twice on the day of a clock change, is refused with an explanation.
- In `total_days`, a day is always 24 hours.

## Frequently asked questions

### How many hours does the night of the switch to winter time last?

It lasts one hour longer. In Paris, from 22:00 on 24 October 2026 to 06:00 on 25 October, 9 hours elapse, because the clock goes back from 3:00 to 2:00.

### How do I calculate a duration that runs past midnight?

Give the date for each time: the tool then has no doubt about the day. From 22:15 on 18 December to 06:45 on 19 December, it counts 8 hours 30 minutes.

### How do I calculate the duration of a flight between two time zones?

Give each local time with its offset, for example `+01:00` for Paris in winter and `-05:00` for New York. The tool then compares the two real instants, without using `time_zone`.

## Related tools

- [Add hours and minutes: total and decimal hours](add-subtract-durations-hours-minutes-total-decimal.md): `add_subtract_durations`
- [Count the days between two dates, with weekdays and weekends](date-difference-days-between-weeks-months-count.md): `date_difference`
- [Convert a time from one time zone to another](convert-time-zone-city-hour-difference-meeting.md): `convert_time_zone`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
