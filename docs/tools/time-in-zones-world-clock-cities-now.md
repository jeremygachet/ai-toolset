---
title: "What time is it in Montreal, Tokyo or Réunion?"
description: "Shows the local time of several cities of the world at the same moment, now or at a chosen time, with each city's date and UTC offset."
lang: en
---

[Français](../fr/outils/time-in-zones-heure-actuelle-plusieurs-villes.md)

# What time is it in Montreal, Tokyo or Réunion?

`time_in_zones` gives the local time of several cities at the same instant, now or at a moment you choose. On 12 January 2027, when it is 15:00 in Paris, it is 9:00 in Montreal and 23:00 in Tokyo. Each line shows the local date and the offset from UTC.

`time_in_zones` is a tool of [Toolset](../toolset.md), in the [Dates, durations and time zones](../toolset.md#dates-durations-and-time-zones) family. It runs on your computer, in Claude Code.

## When should you use `time_in_zones`?

- Check whether it is a good time to call a team abroad.
- Announce an online event with the time in each country.
- Look for a slot that suits participants on several continents.

## How do you run `time_in_zones` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what time is it in Paris, Montreal and Réunion?
/toolset 15:00 in Paris on 12 January 2027: give the time in Montreal and Tokyo
```

Or call this tool directly by its name:

```text
/toolset time_in_zones Europe/Paris America/Montreal Asia/Tokyo
```

## Which parameters does `time_in_zones` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `time_zones` | list: text | Yes | The list of time zones, in the format Region/City, such as `Europe/Paris`, `America/Montreal` or `Indian/Reunion`. |
| `at_datetime` | text | No | The moment wanted, with `Z` or an offset, such as `2027-01-12T15:00:00+01:00`. Default: now, according to your computer's clock. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `time_in_zones`

You ask: "15:00 in Paris on 12 January 2027: give the time in Montreal and Tokyo"

Parameters sent:

```json
{
  "time_zones": [
    "Europe/Paris",
    "America/Montreal",
    "Asia/Tokyo"
  ],
  "at_datetime": "2027-01-12T15:00:00+01:00"
}
```

Answer of the tool:

```json
{
  "operation": "time_in_zones",
  "result": {
    "at_utc": "2027-01-12T14:00:00.000Z",
    "zones": [
      {
        "time_zone": "Europe/Paris",
        "datetime": "2027-01-12T15:00:00+01:00"
      },
      {
        "time_zone": "America/Montreal",
        "datetime": "2027-01-12T09:00:00-05:00"
      },
      {
        "time_zone": "Asia/Tokyo",
        "datetime": "2027-01-12T23:00:00+09:00"
      }
    ]
  }
}
```

At that instant it is 15:00 in Paris, 9:00 in Montreal and 23:00 in Tokyo, on the same day.

## Good to know

- Without `at_datetime`, the time comes from your computer: if its clock is wrong, the result is wrong too.
- A city name alone, such as `Paris`, is refused by the tool. Claude writes out the full time zone name.

## Frequently asked questions

### How do I find a meeting time across several countries?

Choose a time in your city, then ask for the time in the other cities at that same moment. If a city is in the middle of the night, try another time. The tool shows the times; it does not choose the slot for you.

### What is the time zone name for Réunion?

It is `Indian/Reunion`, at UTC+04:00. The gap with Paris is 3 hours in winter and 2 hours in summer, because Réunion does not change its clocks.

## Related tools

- [Convert a time from one time zone to another](convert-time-zone-city-hour-difference-meeting.md): `convert_time_zone`
- [Convert a date to ISO 8601 and a Unix timestamp](format-datetime-iso-8601-unix-timestamp.md): `format_datetime`
- [Describe a time gap in words, such as "in 15 days"](relative-time-how-long-ago-phrase.md): `relative_time`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
