---
title: "Prime number checker and prime factorization calculator"
description: "Check whether a whole number is prime, up to 24 digits, and break it into prime factors, with its divisors and the nearby primes."
lang: en
---

[Français](../fr/outils/check-prime-and-factor-nombre-premier-decomposition-facteurs.md)

# Prime number checker and prime factorization calculator

`check_prime_and_factor` says whether a whole number is prime and, if it is not, breaks it down into prime factors. For example, 84 = 2² × 3 × 7, so 84 is not prime. The tool also gives the number of divisors and the primes just before and just after, for a number of up to 24 digits.

`check_prime_and_factor` is a tool of [Toolset](../toolset.md), in the [Calculations and statistics](../toolset.md#calculations-and-statistics) family. It runs on your computer, in Claude Code.

## When should you use `check_prime_and_factor`?

- Check an arithmetic exercise on prime factors.
- Find all the ways to split a group into equal teams, using the list of divisors.
- Choose a prime number close to a given size for a program.

## How do you run `check_prime_and_factor` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset is 97 a prime number?
/toolset break 360 into prime factors
/toolset what is the first prime after 1,000,000,006?
```

Or call this tool directly by its name:

```text
/toolset check_prime_and_factor 84
```

## Which parameters does `check_prime_and_factor` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `integer` | number or text | Yes | The whole number to examine, up to 24 digits. Above 2^53 (about 9 quadrillion), write it in quotes. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `check_prime_and_factor`

You ask: "Is 91 a prime number?"

Parameters sent:

```json
{
  "integer": 91
}
```

Answer of the tool:

```json
{
  "operation": "check_prime_and_factor",
  "result": {
    "is_prime": false,
    "factorization": "7 × 13",
    "factors": [
      {
        "prime": 7,
        "power": 1
      },
      {
        "prime": 13,
        "power": 1
      }
    ],
    "divisor_count": 4,
    "divisors": [
      1,
      7,
      13,
      91
    ],
    "previous_prime": 89,
    "next_prime": 97
  }
}
```

No: 91 = 7 × 13. It has four divisors. The closest prime numbers are 89 and 97.

## Good to know

- The full list of divisors is given up to 10,000,000 and for 128 divisors at most. Beyond that, the tool only gives their number.
- Breaking down a very large number can take time, especially if it has two large factors.
- Do not use these numbers to make an encryption key: they are far too small.

## Frequently asked questions

### Is 1 a prime number?

No. A prime number has exactly two divisors, 1 and itself, whereas 1 has only one. The smallest prime is 2, and it is the only even one.

### How do I find the number of divisors of a number?

Add 1 to each exponent in its prime factorization, then multiply. For 360 = 2³ × 3² × 5, this gives 4 × 3 × 2 = 24 divisors.

## Related tools

- [GCD and LCM calculator for two or more whole numbers](gcd-lcm-greatest-common-divisor-multiple.md): `gcd_lcm`
- [Modulo calculator: quotient and remainder of a division](modulo-remainder-quotient-division.md): `modulo`
- [Factorial calculator (n!) up to 1000!, exact digits](factorial-count-possible-orderings.md): `factorial`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
