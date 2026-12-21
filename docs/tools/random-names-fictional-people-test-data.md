---
title: "Fake name generator for mockups, demos and test data"
description: "Create up to 100 invented people's names, with or without surname and handle, to fill a mockup, demo or test data set."
lang: en
---

[Français](../fr/outils/random-names-noms-fictifs-personnes.md)

# Fake name generator for mockups, demos and test data

`random_names` invents people's names, such as Avery Kowalski or Nadia Bennett, by pairing at random a first name and a surname from a short international list. You can ask for up to 100, choose feminine, masculine or neutral first names, and add a handle such as @milo.gallagher486.

`random_names` is a tool of [Toolset](../toolset.md), in the [Random draws and identifiers](../toolset.md#random-draws-and-identifiers) family. It runs on your computer, in Claude Code.

## When should you use `random_names`?

- Fill a mockup, a demo or a screenshot without showing real customers.
- Set up fictional accounts to test a form.
- Find a character name quickly for an exercise or a story.

## How do you run `random_names` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset invent 3 people's names for a mockup
/toolset give me 5 neutral first names, without surnames
/toolset create 3 fictional users with their handles
```

Or call this tool directly by its name:

```text
/toolset random_names 3
```

## Which parameters does `random_names` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `count` | whole number | No | The number of names, from 1 to 100. Default: 1. |
| `style` | `any`, `neutral`, `feminine`, `masculine` | No | The type of first names: `feminine`, `masculine`, `neutral` or `any`. Default: `any`. |
| `include_last_name` | `true` or `false` | No | `false` to get first names only. Default: `true`. |
| `include_handle` | `true` or `false` | No | `true` to add a handle to each name. Default: `false`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `random_names`

You ask: "Invent 3 people's names for a mockup"

Parameters sent:

```json
{
  "count": 3
}
```

Answer of the tool:

```json
{
  "operation": "random_names",
  "result": {
    "names": [
      "Avery Kowalski",
      "Lucas Sterling",
      "Nadia Bennett"
    ]
  }
}
```

Three invented names, ready to copy. A new call gives others.

## Good to know

- The list is short: 60 first names and 24 surnames. A name can therefore recur in a long series.
- The names are international and do not make up a French sample.
- An invented name may belong to a real person, and a handle may already be taken.

## Frequently asked questions

### How do I create fictional data with names and emails?

First ask for the names, then ask Claude to write the addresses with a domain reserved for examples, such as `example.com`. `random_names` only creates names and handles.

### Can I get French names?

Not with a setting: the tool has only an international list. For French names, give your own list to `pick_items`, which will draw from it at random.

## Related tools

- [Random picker from a list of names, or shuffle a list](pick-items-draw-lots-shuffle-list.md): `pick_items`
- [UUID generator for v4 and v7 unique identifiers](uuid-unique-identifiers-v4-v7.md): `uuid`
- [Random number generator between two limits](random-numbers-draw-values-range-unique.md): `random_numbers`

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
