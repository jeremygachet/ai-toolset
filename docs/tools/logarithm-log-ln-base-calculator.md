---
title: "Logarithm calculator: log, ln or any base, such as base 2"
description: "Calculate the logarithm of a positive number in base 10, base 2, base e or another base. Example: log of 1,000 in base 10 = 3."
lang: en
---

[Français](../fr/outils/logarithm-calculer-log-ln-log2.md)

# Logarithm calculator: log, ln or any base, such as base 2

`logarithm` calculates the logarithm of a number in the base of your choice: 10, 2, e or another. The logarithm is the power to which the base must be raised to get the number. For example, the logarithm of 1,000 in base 10 is 3, because 10³ = 1,000. The base "e" gives the natural logarithm, written ln.

`logarithm` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `logarithm`?

- Find the number of bits needed to number a set of items.
- Work out how many times a quantity must double to reach a value.
- Check a calculation in decibels, pH or exponential growth.

## How do you run `logarithm` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset log of 1000 in base 10
/toolset what is the logarithm of 1024 in base 2?
/toolset calculate ln(10)
```

Or call this tool directly by its name:

```text
/toolset logarithm 1000 10
```

## Which parameters does `logarithm` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `value` | number | Yes | The number whose logarithm you want, greater than 0. |
| `base` | number or text | Yes | The base: a number greater than 0 and not equal to 1, or `"e"` for the natural logarithm. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `logarithm`

You ask: "How many times must 1 be doubled to reach 1,024?"

Parameters sent:

```json
{
  "value": 1024,
  "base": 2
}
```

Answer of the tool:

```json
{
  "operation": "logarithm",
  "result": {
    "logarithm": 10,
    "base": 2
  }
}
```

It must be doubled 10 times: 2 to the power of 10 gives 1,024.

## Good to know

- The base must always be stated: depending on the textbook or software, "log" means base 10 or base e.
- The result is given to 15 digits at most.

## Frequently asked questions

### What is the difference between log and ln?

The base. ln is base e, about 2.718; log is most often base 10. For 10, log gives 1 and ln gives about 2.303.

### Why can't you calculate the logarithm of 0?

Because no power gives 0: 10 raised to any number is always greater than 0. Negative numbers pose the same problem. The tool refuses these values.

### How many bits are needed to number 1,000,000 items?

20 bits. The logarithm of 1,000,000 in base 2 is about 19.93, which is rounded up.

## Related tools

- [Exact power calculator, for example 2 to the power of 64](power-exponent-calculator-exact-digits.md): `power`
- [Formula calculator: powers, roots, sine and logarithms](evaluate-expression-math-formula-calculator.md): `evaluate_expression`
- [Rule of 72 calculator: years for money to double](doubling-time-rule-of-72-double-money.md): `doubling_time`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
