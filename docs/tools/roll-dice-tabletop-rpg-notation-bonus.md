---
title: "Roll dice for tabletop RPGs: d20, 2d6, 3d8+4"
description: "Roll 1 to 200 dice of 2 to 10,000 sides with role-playing notation. See each die, the bonus, the total and the lowest and highest possible."
lang: en
---

[Français](../fr/outils/roll-dice-lancer-des-jeu-de-role.md)

# Roll dice for tabletop RPGs: d20, 2d6, 3d8+4

`roll_dice` rolls dice from role-playing notation such as d20, 2d6 or 3d6+2. For 3d6+2, it rolls three six-sided dice, adds 2 and gives a total between 5 and 20. The answer shows each die, the bonus, the total and the possible limits.

`roll_dice` is a tool of [Toolset](../toolset.md), in the [Random draws and identifiers](../toolset.md#random-draws-and-identifiers) family. It runs on your computer, in Claude Code.

## When should you use `roll_dice`?

- Play a role-playing game without dice to hand.
- Roll a large number of dice at once, for example 10d6 of damage.
- Illustrate probabilities with a d100 or an unusual die size.

## How do you run `roll_dice` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset roll 3d6+2
/toolset roll a d20 with a bonus of 5
/toolset make a percentile roll, d100
```

Or call this tool directly by its name:

```text
/toolset roll_dice 3d6+2
```

## Which parameters does `roll_dice` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `notation` | text | Yes | The number of dice, the letter d, the number of sides, then an optional bonus or penalty. Examples: `d20`, `2d6`, `3d8+4`, `1d20-1`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `roll_dice`

You ask: "Roll 3d6+2"

Parameters sent:

```json
{
  "notation": "3d6+2"
}
```

Answer of the tool:

```json
{
  "operation": "roll_dice",
  "result": {
    "notation": "3d6+2",
    "rolls": [
      1,
      6,
      6
    ],
    "modifier": 2,
    "total": 15,
    "lowest_possible": 5,
    "highest_possible": 20
  }
}
```

In this test, the dice show 1, 6 and 6, a total of 13, then 15 with the bonus. A new call gives a different roll.

## Good to know

- One call accepts a single group of dice. For 2d6+1d4, Claude makes two rolls and adds them.
- Advantage, reroll or keep notations, such as 2d20kh1, are not recognised.
- A roll covers 1 to 200 dice, with 2 to 10,000 sides.

## Frequently asked questions

### What does 3d6+2 mean?

It means: roll three six-sided dice, add them up, then add 2. The result runs from 5 (three 1s) to 20 (three 6s). Without a number before the d, such as d20, you roll a single die.

### How do I roll a d20 with advantage?

Roll `2d20` and keep the higher of the two numbers in `rolls`, without looking at the total. With disadvantage, keep the lower. Then add your bonus by hand or ask Claude to do it.

### What is the average of 2d6?

The average is 7, as a six-sided die averages 3.5. It is also the most common total: 6 of the 36 combinations give 7.

## Related tools

- [Random number generator between two limits](random-numbers-draw-values-range-unique.md): `random_numbers`
- [Random picker from a list of names, or shuffle a list](pick-items-draw-lots-shuffle-list.md): `pick_items`
- [Mean, median, standard deviation and quartiles calculator](statistics-mean-median-standard-deviation.md): `statistics`

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
