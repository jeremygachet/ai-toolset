---
title: "Random picker from a list of names, or shuffle a list"
description: "Pick one or more items at random from a list, or shuffle the whole list to set a running order. Each line has the same chance."
lang: en
---

[Français](../fr/outils/pick-items-tirage-au-sort-liste.md)

# Random picker from a list of names, or shuffle a list

`pick_items` picks one or more items at random from a list you give: first names, teams, ideas or tasks. With Alice, Bruno, Chloé and David, it can select one person, or shuffle the four names to set an order of turns. Each line in the list has the same chance of being drawn.

`pick_items` is a tool of [Toolset](../toolset.md), in the [Random draws and identifiers](../toolset.md#random-draws-and-identifiers) family. It runs on your computer, in Claude Code.

## When should you use `pick_items`?

- Choose who leads the meeting or starts a game.
- Set a random order of presentations.
- Pick the winners of an internal contest from those who signed up.

## How do you run `pick_items` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset pick one person at random from Alice, Bruno, Chloé and David
/toolset shuffle this list to set a running order: Alice, Bruno, Chloé, David
/toolset choose 2 different winners from Alice, Bruno, Chloé and David
```

Or call this tool directly by its name:

```text
/toolset pick_items Alice,Bruno,Chloé,David 1
```

## Which parameters does `pick_items` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `items` | list: text | Yes | The list of items. An empty item is refused. |
| `count` | whole number | No | The number of items to draw, from 1 to 200. Default: 1. Give the total number of items to shuffle the list. |
| `allow_repeats` | `true` or `false` | No | `true` so that an item can come up more than once. Default: `false`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `pick_items`

You ask: "Pick one person at random from Alice, Bruno, Chloé and David"

Parameters sent:

```json
{
  "items": [
    "Alice",
    "Bruno",
    "Chloé",
    "David"
  ],
  "count": 1
}
```

Answer of the tool:

```json
{
  "operation": "pick_items",
  "result": {
    "drawn": 1,
    "from": 4
  },
  "untrusted_content": {
    "picked": [
      "David"
    ]
  }
}
```

David was picked from the four names. A new call may give another.

## Good to know

- A name written twice in the list has twice the chance. The tool warns when this is the case.
- Without repeats, you cannot draw more items than the list contains.
- The draw is not recorded. For a contest with rules, keep a record and follow the planned procedure.

## Frequently asked questions

### How do I shuffle a list of names at random?

Ask for as many names as the list contains. `pick_items` returns all of them, each once, in a random order.

### How do I form teams at random?

Shuffle the whole list first, then cut it into groups of the size you want. For 12 people and 3 teams, the first 4 names form the first team, the next 4 the second, and so on. Claude can do this split.

## Related tools

- [Random number generator between two limits](random-numbers-draw-values-range-unique.md): `random_numbers`
- [Roll dice for tabletop RPGs: d20, 2d6, 3d8+4](roll-dice-tabletop-rpg-notation-bonus.md): `roll_dice`
- [Fake name generator for mockups, demos and test data](random-names-fictional-people-test-data.md): `random_names`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
