---
title: "Decode a JWT: read header, payload and dates"
description: "Shows the header and payload of a JWT token, with its creation and expiry dates in readable form. The signature is not verified, and the tool says so."
lang: en
---

[Français](../fr/outils/decode-jwt-lire-jeton-json-web-token.md)

# Decode a JWT: read header, payload and dates

`decode_jwt` reads a JWT token and shows its header, its payload and its dates in readable form. For example, the `iat` value 1764576000 becomes 1 December 2025 at 8:00 UTC. The tool does not verify the signature: it shows what the token claims, without proving that it is true.

`decode_jwt` is a tool of [Toolset](../toolset.md), in the [Text hashes and encodings](../toolset.md#text-hashes-and-encodings) family. It runs on your computer, in Claude Code.

## When should you use `decode_jwt`?

- Understand why an API refuses a token: date passed, wrong recipient or missing permission.
- Check the information your application puts in its test tokens.
- Read the signing algorithm announced in the header.

## How do you run `decode_jwt` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset decode this test JWT: eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.c2ln
/toolset which signing algorithm does this test JWT announce? eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.c2ln
```

Or call this tool directly by its name:

```text
/toolset decode_jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.c2ln
```

## Which parameters does `decode_jwt` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `token` | text | Yes | The whole token, with its three parts separated by dots. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `decode_jwt`

You ask: "What does this test JWT contain?"

Parameters sent:

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0MiIsIm5hbWUiOiJNYXJpZSBMZXJveSIsImlhdCI6MTc2NDU3NjAwMH0.c2lnbmF0dXJl"
}
```

Answer of the tool:

```json
{
  "operation": "decode_jwt",
  "result": {
    "signature_verified": false,
    "issued_at": "2025-12-01T08:00:00.000Z"
  },
  "warnings": [
    "Signature not verified: anyone can write a token with this content."
  ],
  "untrusted_content": {
    "header": {
      "alg": "HS256",
      "typ": "JWT"
    },
    "payload": {
      "sub": "42",
      "name": "Marie Leroy",
      "iat": 1764576000
    }
  }
}
```

This made-up token concerns user 42, Marie Leroy. It claims to have been created on 1 December 2025 at 8:00 UTC. Its signature has not been checked.

## Good to know

- Do not rely on the content to grant access: without checking the signature, anyone can write a similar token.
- A valid token opens access. Avoid pasting a production token that is still active into a conversation.
- Dates are given in UTC.

## Frequently asked questions

### Is the content of a JWT encrypted?

No, not in an ordinary signed JWT. Its content is only encoded in Base64 and can be read without a key. So do not put a password or confidential data in it.

### What do iat, nbf and exp mean in a JWT?

`iat` is the creation date, `nbf` the date before which the token is not valid, and `exp` its expiry date. They are Unix timestamps, in seconds. The tool converts them into `issued_at`, `valid_from` and `expires_at`.

### How do I verify the signature of a JWT?

Use the JWT library of your server, with the expected key and the algorithm you chose. `decode_jwt` asks for no key and always returns `signature_verified` as `false`.

## Related tools

- [Convert a Unix timestamp to a readable date](unix-timestamp-to-date-epoch-seconds-milliseconds-converter.md): `unix_timestamp_to_date`
- [Encode and decode Base64, URL, HTML, hex or Morse](convert-encoding-base64-url-html-morse.md): `convert_encoding`
- [Format or minify JSON and sort its keys](format-json-indent-minify-sort-keys.md): `format_json`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
