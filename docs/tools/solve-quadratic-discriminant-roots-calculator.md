---
title: "Quadratic equation solver with discriminant and vertex"
description: "Solve ax² + bx + c = 0: discriminant, real or complex roots and parabola vertex. Example: x² - 3x + 2 = 0 has the solutions 1 and 2."
lang: en
---

[Français](../fr/outils/solve-quadratic-equation-second-degre-discriminant.md)

# Quadratic equation solver with discriminant and vertex

`solve_quadratic` solves a quadratic equation of the form ax² + bx + c = 0. It gives the discriminant, the solutions and the vertex of the parabola. For example, x² - 3x + 2 = 0 has two solutions, 2 and 1, and its discriminant is 1. If there is no real solution, the tool gives the complex solutions.

`solve_quadratic` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `solve_quadratic`?

- Check the solutions of a maths exercise.
- Find the vertex of a parabola, so the maximum or minimum of a function.
- Work out when a trajectory or a cost reaches a given value.

## How do you run `solve_quadratic` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset solve 2x² - 4x - 6 = 0
/toolset what are the solutions of x² + 2x + 5 = 0?
```

Or call this tool directly by its name:

```text
/toolset solve_quadratic 1 -3 2
```

## Which parameters does `solve_quadratic` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `a` | number | Yes | The number in front of x². If it is 0, the tool solves the linear equation bx + c = 0. |
| `b` | number | Yes | The number in front of x, with its sign. |
| `c` | number | Yes | The constant number, with its sign. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `solve_quadratic`

You ask: "Solve 2x² - 4x - 6 = 0."

Parameters sent:

```json
{
  "a": 2,
  "b": -4,
  "c": -6
}
```

Answer of the tool:

```json
{
  "operation": "solve_quadratic",
  "result": {
    "kind": "two real roots",
    "roots": [
      3,
      -1
    ],
    "discriminant": 64,
    "vertex": {
      "x": 1,
      "y": -8
    }
  },
  "assumptions": [
    "The equation is ax^2 + bx + c = 0."
  ]
}
```

The equation has two solutions: 3 and -1. The parabola is at its lowest at x = 1, where it equals -8.

## Good to know

- First put everything on one side: 2x² = 4x + 6 becomes 2x² - 4x - 6 = 0.
- The solutions are decimal numbers: the square root of 2 is shown as 1.4142135623731, not √2.

## Frequently asked questions

### What does a negative discriminant mean?

The equation has no real solution: the parabola does not cross the x-axis. For x² + 2x + 5 = 0, the discriminant is -16 and the two complex solutions are -1 + 2i and -1 - 2i.

### What is the formula for the discriminant?

Δ = b² - 4ac. If it is positive there are two solutions, (-b + √Δ) / 2a and (-b - √Δ) / 2a. If it is zero there is only one, -b / 2a: this is the case for x² - 6x + 9 = 0, whose solution is 3.

## Related tools

- [Formula calculator: powers, roots, sine and logarithms](evaluate-expression-math-formula-calculator.md): `evaluate_expression`
- [Exact power calculator, for example 2 to the power of 64](power-exponent-calculator-exact-digits.md): `power`
- [Rule of three calculator: find the missing value](solve-proportion-rule-of-three-calculator.md): `solve_proportion`

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
