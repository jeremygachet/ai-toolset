---
title: "Random number generator between two limits"
description: "Draw 1 to 500 random numbers between a minimum and a maximum, whole or decimal, with or without repeats, sorted if you wish."
lang: en
---

[Français](../fr/outils/random-numbers-tirer-nombres-hasard.md)

# Random number generator between two limits

`random_numbers` draws random numbers between a minimum and a maximum, both included. You choose how many, up to 500, the number of decimals, the sort order and whether repeats are allowed. For example, it can pick 5 case files to check out of 200. The numbers come from the computer's random generator, not from the language model.

`random_numbers` is a tool of [Toolset](../toolset.md), in the [Random draws and identifiers](../toolset.md#random-draws-and-identifiers) family. It runs on your computer, in Claude Code.

## When should you use `random_numbers`?

- Choose a sample of files, invoices or lines to check.
- Draw winning numbers without repeats for a raffle.
- Create test values for a spreadsheet or a program.

## How do you run `random_numbers` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset draw 5 different numbers between 1 and 200, sorted
/toolset give me one random number between 1 and 100
/toolset draw 4 numbers with 2 decimals between 0 and 1
```

Or call this tool directly by its name:

```text
/toolset random_numbers 1 200 count=5 unique=true sort=asc
```

## Which parameters does `random_numbers` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `min` | number | Yes | The smallest possible number. It can come up. |
| `max` | number | Yes | The largest possible number. It can come up. |
| `count` | whole number | No | How many numbers, from 1 to 500. Default: 1. |
| `decimals` | whole number | No | The number of decimals, from 0 to 6. Default: 0, so whole numbers. |
| `unique` | `true` or `false` | No | `true` to never draw the same number twice. Default: `false`. |
| `sort` | `none`, `asc`, `desc` | No | The order of the list: `none` for the draw order, `asc` from smallest to largest, `desc` from largest to smallest. Default: `none`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `random_numbers`

You ask: "Draw 5 different numbers between 1 and 200, sorted"

Parameters sent:

```json
{
  "min": 1,
  "max": 200,
  "count": 5,
  "unique": true,
  "sort": "asc"
}
```

Answer of the tool:

```json
{
  "operation": "random_numbers",
  "result": {
    "numbers": [
      33,
      76,
      79,
      125,
      194
    ]
  }
}
```

In this test, the numbers 33, 76, 79, 125 and 194 came up. A new call gives different numbers.

## Good to know

- A draw cannot be replayed: there is no seed to give. Keep the answer if you need to justify it.
- With `unique`, the number requested cannot exceed the number of possible values.
- If a limit has decimals, `decimals` must allow at least as many.

## Frequently asked questions

### How do I draw random numbers without repeats?

Ask for "different" numbers: Claude sets `unique` to `true`. If the request is impossible, such as 11 different numbers between 1 and 10, the tool refuses rather than repeat a value.

### Why not just ask an AI for a random number?

Because a language model writes a plausible number without really drawing one: some values may come up more often. Here, a program draws the number, and each value has the same chance.

## Related tools

- [Random picker from a list of names, or shuffle a list](pick-items-draw-lots-shuffle-list.md): `pick_items`
- [Roll dice for tabletop RPGs: d20, 2d6, 3d8+4](roll-dice-tabletop-rpg-notation-bonus.md): `roll_dice`
- [Mean, median, standard deviation and quartiles calculator](statistics-mean-median-standard-deviation.md): `statistics`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
