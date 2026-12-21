---
title: "Convert a time from one time zone to another"
description: "Finds the local time of a meeting in another city, on the right date, using that day's real offset and the summer or winter time in force."
lang: en
---

[Français](../fr/outils/convert-time-zone-convertir-decalage-horaire.md)

# Convert a time from one time zone to another

`convert_time_zone` converts a date and time from one time zone to another. On 12 January 2027, 15:00 in Paris corresponds to 9:00 in New York, 6 hours earlier. The tool applies the offset for the requested day, so each country's summer or winter time is respected.

`convert_time_zone` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `convert_time_zone`?

- Give the time of a meeting to a colleague or a client abroad.
- Read a UTC time found in a technical log or an invitation.
- Check whether a call falls on the day before or the day after for the other person.

## How do you run `convert_time_zone` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset 15:00 in Paris on 12 January 2027, what time is it in New York?
/toolset convert 18:00 UTC on 12 January 2027 to Paris time
/toolset 09:00 in Tokyo on 12 January 2027, what time is that in Paris?
```

Or call this tool directly by its name:

```text
/toolset convert_time_zone 2027-01-12T15:00:00 Europe/Paris America/New_York
```

## Which parameters does `convert_time_zone` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `datetime` | text | Yes | The local date and time in the starting time zone, such as `2027-01-12T15:00:00`, without `Z` or an offset. |
| `from_time_zone` | text | Yes | The starting time zone, in the format Region/City such as `Europe/Paris`, or `UTC`. |
| `to_time_zone` | text | Yes | The destination time zone, in the same format, such as `America/New_York`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `convert_time_zone`

You ask: "15:00 in Paris on 12 January 2027, what time is it in New York?"

Parameters sent:

```json
{
  "datetime": "2027-01-12T15:00:00",
  "from_time_zone": "Europe/Paris",
  "to_time_zone": "America/New_York"
}
```

Answer of the tool:

```json
{
  "operation": "convert_time_zone",
  "result": {
    "datetime": "2027-01-12 09:00:00",
    "time_zone": "America/New_York",
    "utc_offset": "UTC-05:00",
    "from_utc_offset": "UTC+01:00",
    "difference_hours": -6
  }
}
```

It is 9:00 in New York, on the same day. New York is at UTC-05:00 and Paris at UTC+01:00: the gap is 6 hours.

## Good to know

- Abbreviations such as EST or CET are refused. Claude replaces them with a city, for example `America/New_York`.
- On the day of a clock change, a skipped or repeated time is refused. The message gives the two possible UTC times.
- The tool converts to one time zone at a time. For several cities, use `time_in_zones`.

## Frequently asked questions

### What is the time difference between Paris and New York?

It is 6 hours for most of the year, and 5 hours for a few weeks in March and in the autumn. The two countries do not change their clocks on the same day. On 22 March 2027, for example, 15:00 in Paris corresponds to 10:00 in New York.

### How do I convert UTC time to French time?

Add 1 hour in winter and 2 hours in summer for metropolitan France. 18:00 UTC on 12 January 2027 corresponds to 19:00 in Paris. `convert_time_zone` picks the right offset from the date.

## Related tools

- [What time is it in Montreal, Tokyo or Réunion?](time-in-zones-world-clock-cities-now.md): `time_in_zones`
- [Calculate the time between two times, even across two days](duration-between-hours-elapsed-overnight-clock-change.md): `duration_between`
- [Convert a date to ISO 8601 and a Unix timestamp](format-datetime-iso-8601-unix-timestamp.md): `format_datetime`

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
