---
title: "Factorial calculator (n!) up to 1000!, exact digits"
description: "Calculate the factorial of a whole number from 0 to 1000 with all its digits, its number of digits and its trailing zeros."
lang: en
---

[Français](../fr/outils/factorial-nombre-ordres-possibles.md)

# Factorial calculator (n!) up to 1000!, exact digits

`factorial` calculates the factorial of a whole number: the product of all the whole numbers from 1 up to it. For example, 5! = 5 × 4 × 3 × 2 × 1 = 120. This is the number of ways to order 5 objects. The tool gives all the digits, from 0! to 1000!, without rounding.

`factorial` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `factorial`?

- Count the possible orders of a list of people, tasks or products.
- Estimate whether a program can try every permutation of a problem.
- Check an exercise on probability or counting.

## How do you run `factorial` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset calculate the factorial of 25
/toolset in how many ways can you arrange 10 books?
```

Or call this tool directly by its name:

```text
/toolset factorial 20
```

## Which parameters does `factorial` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `n` | whole number | Yes | The whole number, from 0 to 1000. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `factorial`

You ask: "Calculate 25 factorial."

Parameters sent:

```json
{
  "n": 25
}
```

Answer of the tool:

```json
{
  "operation": "factorial",
  "result": {
    "value": "15511210043330985984000000",
    "digits": 26,
    "trailing_zeros": 6,
    "approximately": "1.551121 × 10^25"
  }
}
```

25! has 26 digits and ends with 6 zeros. For large results, the tool adds a short form: about 1.55 × 10^25.

## Good to know

- Negative numbers, decimals or numbers above 1000 are refused.
- The factorial counts the orders of all the objects. To choose only a few objects, use `ncr(n, r)` or `npr(n, r)` in `evaluate_expression`.

## Frequently asked questions

### Why is 0! equal to 1?

Because there is only one way to arrange zero objects: do nothing. This value also keeps the rule n! = n × (n - 1)! true for n = 1.

### How many possible orders are there for a 52-card deck?

52!, about 8.07 × 10^67, a number with 68 digits.

### How many zeros are there at the end of 100!?

24. The tool gives this number in `trailing_zeros`, so you do not have to count them by hand.

## Related tools

- [Formula calculator: powers, roots, sine and logarithms](evaluate-expression-math-formula-calculator.md): `evaluate_expression`
- [Exact power calculator, for example 2 to the power of 64](power-exponent-calculator-exact-digits.md): `power`
- [Prime number checker and prime factorization calculator](check-prime-and-factor-divisors-factorization-calculator.md): `check_prime_and_factor`

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
