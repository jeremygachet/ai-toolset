---
title: "Convert a Unix timestamp to a readable date"
description: "Turns a Unix time in seconds, milliseconds, microseconds or nanoseconds into a UTC date, without losing digits or mixing up the units."
lang: en
---

[Français](../fr/outils/unix-timestamp-to-date-lire-heure-unix.md)

# Convert a Unix timestamp to a readable date

`unix_timestamp_to_date` turns a Unix time, that is, a number of seconds since 1 January 1970, into a readable date. For example, 1800000000 corresponds to 15 January 2027 at 8:00 UTC. The tool also accepts milliseconds, microseconds and nanoseconds, and keeps every digit of the fraction.

`unix_timestamp_to_date` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `unix_timestamp_to_date`?

- Read the date from a log line, an API response or a database field.
- Check an expiry date written as a number.
- Tell whether a value is in seconds or in milliseconds.

## How do you run `unix_timestamp_to_date` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what date does the timestamp 1800000000 in seconds correspond to?
/toolset convert the timestamp 1800000000123 in milliseconds to a date
```

Or call this tool directly by its name:

```text
/toolset unix_timestamp_to_date 1800000000 seconds
```

## Which parameters does `unix_timestamp_to_date` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `timestamp` | text | Yes | The Unix time, written as digits in quotation marks, with a minus sign for a date before 1970. |
| `unit` | `seconds`, `milliseconds`, `microseconds`, `nanoseconds` | Yes | The unit of the number: `seconds`, `milliseconds`, `microseconds` or `nanoseconds`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `unix_timestamp_to_date`

You ask: "What date does the timestamp 1800000000 in seconds correspond to?"

Parameters sent:

```json
{
  "timestamp": "1800000000",
  "unit": "seconds"
}
```

Answer of the tool:

```json
{
  "operation": "unix_timestamp_to_date",
  "result": {
    "utc_iso": "2027-01-15T08:00:00.000Z",
    "unix_seconds": 1800000000
  }
}
```

It is 15 January 2027 at 8:00 UTC, so 9:00 in Paris.

## Good to know

- The date is given in UTC. For Paris time, follow up with `convert_time_zone`.
- Decimal numbers are refused: use a finer unit to keep fractions of a second.
- A wrong unit that still gives a possible date is not detected. Check that the year obtained makes sense.

## Frequently asked questions

### Is my timestamp in seconds or in milliseconds?

Count the digits: a current date has 10 digits in seconds and 13 in milliseconds. If 13 digits are read as seconds, the tool refuses and shows the date the other units would give.

### What is the 2038 problem?

It is the limit of Unix times stored in a signed 32-bit number. The largest value, 2147483647, corresponds to 19 January 2038 at 3:14 and 7 seconds UTC. Beyond that, these older systems cannot represent the date.

## Related tools

- [Convert a date to ISO 8601 and a Unix timestamp](format-datetime-iso-8601-unix-timestamp.md): `format_datetime`
- [Convert a time from one time zone to another](convert-time-zone-city-hour-difference-meeting.md): `convert_time_zone`
- [Decode a JWT: read header, payload and dates](decode-jwt-json-web-token-payload.md): `decode_jwt`

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
