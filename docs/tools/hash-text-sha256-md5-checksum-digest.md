---
title: "Calculate a SHA-256 or MD5 hash of text"
description: "Calculates the exact hash of a text with SHA-256, SHA-384, SHA-512, SHA-1 or MD5, in hex or Base64, and flags a forgotten space."
lang: en
---

[Français](../fr/outils/hash-text-empreinte-sha256-md5-texte.md)

# Calculate a SHA-256 or MD5 hash of text

`hash_text` calculates the hash of a text, also called a digest, with SHA-256, SHA-384, SHA-512, SHA-1 or MD5. The same text always gives the same hash, and changing a single letter changes it. MD5 and SHA-1 are not safe for security: keep them to spot accidental changes.

`hash_text` is a tool of [Toolset](../toolset.md), in the [Text hashes and encodings](../toolset.md#text-hashes-and-encodings) family. It runs on your computer, in Claude Code.

## When should you use `hash_text`?

- Compare two texts without rereading them: different SHA-256 hashes prove that they differ.
- Check the value expected by an API, a cache or a test.
- Reproduce an MD5 hash requested by an old system, without giving it any security role.

## How do you run `hash_text` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset calculate the SHA-256 of the text "Bonjour"
/toolset give the MD5 hash of "Bonjour" for an old system
```

Or call this tool directly by its name:

```text
/toolset hash_text Bonjour sha256
```

## Which parameters does `hash_text` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | Yes | The exact text, read as UTF-8. Every space and every capital letter counts. |
| `algorithm` | `md5`, `sha1`, `sha256`, `sha384`, `sha512` | No | The method: `sha256`, `sha384` or `sha512`. `sha1` and `md5` exist for old systems and are not safe. |
| `algorithms` | list: `md5`, `sha1`, `sha256`, `sha384`, `sha512` | No | Several methods for the same text, as a list: `["sha256", "md5"]` gives both hashes. The methods are `sha256`, `sha384`, `sha512`, `sha1` and `md5`. Give `algorithms` or `algorithm`, not both. The result gives one hash for each method. |
| `digest_format` | `hex`, `base64` | No | The form of the result: `hex` (hexadecimal) or `base64`. Default: `hex`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `hash_text`

You ask: "Calculate the SHA-256 of the text “Bonjour”"

Parameters sent:

```json
{
  "text": "Bonjour",
  "algorithm": "sha256"
}
```

Answer of the tool:

```json
{
  "operation": "hash_text",
  "result": {
    "algorithm": "sha256",
    "digest_format": "hex",
    "digest": "9172e8eec99f144f72eca9a568759580edadb2cfd154857f07e657569493bc44"
  }
}
```

The hash of "Bonjour" has 64 hexadecimal characters. With "bonjour" in lower case, it would be completely different.

## Good to know

- MD5 and SHA-1 are broken for security: it is possible to make two different contents with the same hash. Do not use them as a signature or as a protection.
- To store passwords, even SHA-256 alone is not enough. Use a method designed for this, such as Argon2 or bcrypt.
- The text you write remains visible in your conversation. Do not put a real password in it.
- For a file, use `checksum_file`, which reads its exact bytes.

## Frequently asked questions

### Is MD5 still safe?

No, MD5 is no longer safe, and neither is SHA-1. Two different contents can be deliberately made to have the same hash. They remain usable to detect a copying error, but choose SHA-256 as soon as a malicious person could interfere.

### Can you recover a text from its SHA-256 hash?

Not by reverse calculation. However, a short or common text can be guessed by trying many possibilities. A hash is therefore not enough to hide a first name, a date or a weak password.

### Why is my hash different from the one given by another tool?

Most often, an invisible character changes everything: a line break at the end, a space, or a different encoding. `hash_text` adds nothing to the text and warns if it starts or ends with a space or a line break.

## Related tools

- [Verify a file's SHA-256 or MD5 checksum](checksum-file-verify-download-hash-sha256-md5.md): `checksum_file`
- [Encode and decode Base64, URL, HTML, hex or Morse](convert-encoding-base64-url-html-morse.md): `convert_encoding`
- [Show invisible characters, tabs and non-breaking spaces](show-whitespace-invisible-characters-tabs-line-endings.md): `show_whitespace`

## Release notes

### Toolset 2, 21 December 2026

- New field `algorithms`: several hashes of the same text in one call.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
