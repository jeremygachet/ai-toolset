---
title: "NanoID generator for short, unique IDs"
description: "Create compact random identifiers for links, codes or references: length from 1 to 128, and an alphabet you choose, including one with no 0/O or 1/l."
lang: en
---

[Français](../fr/outils/nanoid-identifiants-courts-url.md)

# NanoID generator for short, unique IDs

`nanoid` creates short random identifiers that can be used in a web address, such as SxeJZHVMUu2y4tuZOxLzZ. By default, each has 21 characters taken from letters, digits, the hyphen and the underscore. You can change the length and the alphabet, for example to avoid characters that look alike.

`nanoid` is a tool of [Toolset](../toolset.md), in the [Random draws and identifiers](../toolset.md#random-draws-and-identifiers) family. It runs on your computer, in Claude Code.

## When should you use `nanoid`?

- Create share links or short file names.
- Give easy-to-copy references, with no confusion between 0 and O.
- Replace a UUID when 36 characters are too long.

## How do you run `nanoid` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset create 3 codes of 10 characters with no look-alike characters
/toolset generate 2 NanoIDs
/toolset create 5 identifiers of 12 characters with lowercase letters only
```

Or call this tool directly by its name:

```text
/toolset nanoid 3 10 no_lookalikes
```

## Which parameters does `nanoid` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `count` | whole number | No | The number of identifiers, from 1 to 500. Default: 1. |
| `size` | whole number | No | The number of characters in each, from 1 to 128. Default: 21. |
| `alphabet` | `url_safe`, `alphanumeric`, `no_lookalikes`, `hex_lower`, `hex_upper`, `lowercase`, `numbers`, `custom` | No | The characters allowed: `url_safe` (letters, digits, _ and -), `alphanumeric` (letters and digits), `no_lookalikes` (without look-alike characters), `hex_lower` and `hex_upper` (hexadecimal), `lowercase` (lowercase letters), `numbers` (digits) or `custom` (your own list). Default: `url_safe`. |
| `custom_alphabet` | text | No | Your list of at least 2 different ASCII characters. It is required with `alphabet` set to `custom`, and refused otherwise. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `nanoid`

You ask: "Create 3 codes of 10 characters with no look-alike characters"

Parameters sent:

```json
{
  "count": 3,
  "size": 10,
  "alphabet": "no_lookalikes"
}
```

Answer of the tool:

```json
{
  "operation": "nanoid",
  "result": {
    "ids": [
      "mBXHQYJgaU",
      "FVXjbNnehr",
      "ARCnRbarrP"
    ],
    "entropy_bits": 56.1
  }
}
```

Three codes from a test run, with no 0, O, 1, I or l. A new call creates others.

## Good to know

- The shorter an identifier, the higher the risk of a duplicate. The tool warns if the same value comes up twice in one call, but it does not know your existing identifiers.
- The codes appear in your conversation. For a password, use a password manager instead.
- A long series of long identifiers may exceed the size of an answer. The tool then says how many to ask for.

## Frequently asked questions

### What is the difference between a NanoID and a UUID?

A NanoID is shorter: 21 characters instead of 36, for comparable randomness (126 bits against 122 for a v4 UUID). The UUID has the advantage of a standard format, recognised by many databases.

### Which length should I choose for a NanoID?

Keep 21 characters if nothing requires you to shorten it. Check `entropy_bits` to compare: 10 characters from the default alphabet give 60 bits, against 126 for 21 characters. For a short code, check for duplicates before you save it.

## Related tools

- [UUID generator for v4 and v7 unique identifiers](uuid-unique-identifiers-v4-v7.md): `uuid`
- [Random number generator between two limits](random-numbers-draw-values-range-unique.md): `random_numbers`
- [Calculate a SHA-256 or MD5 hash of text](hash-text-sha256-md5-checksum-digest.md): `hash_text`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
