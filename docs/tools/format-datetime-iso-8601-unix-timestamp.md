---
title: "Convert a date to ISO 8601 and a Unix timestamp"
description: "Writes a date and time in every technical form: UTC, local time with offset, Unix seconds and milliseconds, ISO week and RFC 2822."
lang: en
---

[Français](../fr/outils/format-datetime-date-iso-8601-heure-unix.md)

# Convert a date to ISO 8601 and a Unix timestamp

`format_datetime` writes a date and time in the formats software uses: ISO 8601 in UTC and in local time, Unix timestamp in seconds and milliseconds, week date and RFC 2822. For example, 9:00 on 15 January 2027 in Paris gives the timestamp 1800000000.

`format_datetime` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `format_datetime`?

- Prepare a date for an API, a database or a configuration file.
- Get a Unix timestamp from a date written in the French style.
- Write the date for an email header or an RSS feed.

## How do you run `format_datetime` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset give the Unix timestamp of 15 January 2027 at 9:00, Paris time
/toolset write 20 December 2026 at 18:30, Paris time, in ISO 8601 UTC
```

Or call this tool directly by its name:

```text
/toolset format_datetime 2027-01-15T09:00:00 Europe/Paris
```

## Which parameters does `format_datetime` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `datetime` | text | Yes | The date and time in ISO 8601 format, such as `2027-01-15T09:00:00`, with `Z` or an offset if you know it. A date without a time is read as 00:00. |
| `time_zone` | text | No | The time zone, such as `Europe/Paris`. It is needed if the value has neither `Z` nor an offset. It also adds the local form to the answer. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `format_datetime`

You ask: "Give the Unix timestamp of 15 January 2027 at 9:00, Paris time"

Parameters sent:

```json
{
  "datetime": "2027-01-15T09:00:00",
  "time_zone": "Europe/Paris"
}
```

Answer of the tool:

```json
{
  "operation": "format_datetime",
  "result": {
    "utc_iso": "2027-01-15T08:00:00.000Z",
    "local_iso": "2027-01-15T09:00:00+01:00",
    "unix_seconds": 1800000000,
    "unix_milliseconds": 1800000000000,
    "week_date": "2027-W02-5",
    "ordinal_date": "2027-015",
    "rfc2822": "Fri, 15 Jan 2027 08:00:00 GMT"
  },
  "assumptions": [
    "week_date and ordinal_date are those of the date in Europe/Paris."
  ]
}
```

9:00 in Paris corresponds to 8:00 UTC, which is 1800000000 seconds since 1 January 1970. It is a Friday in week 2 of 2027.

## Good to know

- The week date and day of the year are those of the time zone given, or of UTC if none is given.
- The RFC 2822 form is always written in GMT, even when you give a time zone.
- If the value already has an offset, that offset sets the instant, not `time_zone`.

## Frequently asked questions

### What does the Z at the end of an ISO 8601 date mean?

The Z means the time is in UTC. `2027-01-15T08:00:00Z` and `2027-01-15T09:00:00+01:00` refer to the same instant: the first is in UTC, the second is Paris time in winter.

### How do I read a date like 2027-W02-5?

It is an ISO week date: year 2027, week 2, day 5, which is Friday. It refers to 15 January 2027.

## Related tools

- [Convert a Unix timestamp to a readable date](unix-timestamp-to-date-epoch-seconds-milliseconds-converter.md): `unix_timestamp_to_date`
- [Find the ISO 8601 week number of a date](iso-week-info-quarter-day-of-year-number.md): `iso_week_info`
- [Convert a time from one time zone to another](convert-time-zone-city-hour-difference-meeting.md): `convert_time_zone`

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
