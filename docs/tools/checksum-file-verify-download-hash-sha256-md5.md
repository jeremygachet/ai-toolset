---
title: "Verify a file's SHA-256 or MD5 checksum"
description: "Calculates a file's SHA-256, SHA-512, SHA-1 or MD5 checksum and compares it with the one the publisher gives, to check a download."
lang: en
---

[Français](../fr/outils/checksum-file-verifier-empreinte-sha256-md5.md)

# Verify a file's SHA-256 or MD5 checksum

`checksum_file` calculates a file's checksum (hash) using SHA-256, SHA-384, SHA-512, SHA-1 or MD5, and says whether it matches the one you expect. Two identical files have the same checksum; a single different byte changes it. A SHA-256 checksum is written with 64 hexadecimal characters, whatever the file size.

`checksum_file` is a tool of [Toolset](../toolset.md), in the [File checksums and duplicates](../toolset.md#file-checksums-and-duplicates) family. It runs on your computer, in Claude Code.

## When should you use `checksum_file`?

- Check that a downloaded program is complete and matches the checksum published by its publisher.
- Check that a copy or a backup is identical to the original.
- Record the checksum of a delivered document, so you can later confirm that a file is the same.

## How do you run `checksum_file` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset calculate the SHA-256 of C:/Documents/contrat.pdf
/toolset is the MD5 of C:/Documents/contrat.pdf 9b60b542e95272b935b53e180aafd1ef?
```

Or call this tool directly by its name:

```text
/toolset checksum_file C:/Documents/contrat.pdf sha256
```

## Which parameters does `checksum_file` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the file to check. Any file type is suitable. |
| `algorithm` | `md5`, `sha1`, `sha256`, `sha384`, `sha512` | No | The calculation method, the same as the one used for the expected checksum. Without a particular instruction, use `sha256`. |
| `algorithms` | list: `md5`, `sha1`, `sha256`, `sha384`, `sha512` | No | Several methods from one reading of the file, as a list: `["sha256", "sha1"]` gives both checksums. The methods are `sha256`, `sha384`, `sha512`, `sha1` and `md5`. Give `algorithms` or `algorithm`, not both, and not with `expected_hash`. The result gives one checksum for each method. |
| `expected_hash` | text | No | The expected checksum, in hexadecimal, in upper or lower case. The response then contains `match`: `true` if it matches, `false` otherwise. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `checksum_file`

You ask: "Is the SHA-256 of C:/Documents/contrat.pdf 9ef2cca5b62c38fd1adfaf226acf595531fd27be49d82baa0099e562be234189?"

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "algorithm": "sha256",
  "expected_hash": "9ef2cca5b62c38fd1adfaf226acf595531fd27be49d82baa0099e562be234189"
}
```

Answer of the tool:

```json
{
  "operation": "checksum_file",
  "result": {
    "algorithm": "sha256",
    "hash": "9ef2cca5b62c38fd1adfaf226acf595531fd27be49d82baa0099e562be234189",
    "bytes": 4037,
    "match": true
  }
}
```

`match` is `true`: the file of 4,037 bytes has exactly the expected checksum.

## Good to know

- MD5 and SHA-1 are no longer secure against deliberate tampering. Use them only to detect a copying error, or if they are the only checksum published.
- A correct checksum proves that the file is the one described, not that it is safe. Take the expected checksum from the official website.
- The expected checksum must have the length of the chosen method: 32 characters for MD5, 40 for SHA-1, 64 for SHA-256, 96 for SHA-384, 128 for SHA-512.

## Frequently asked questions

### How do I know which algorithm produced a checksum?

Count its hexadecimal characters: 32 usually means MD5, 40 means SHA-1, 64 means SHA-256 and 128 means SHA-512. The download page usually says which one it is.

### Does renaming a file change its checksum?

No. The checksum depends only on the content. The name, the folder and the modification date have no effect.

### What should I do if the checksum does not match?

Do not open the file. Check that you are comparing the right version and the right method, then download it again from the official website. If the difference persists, contact the publisher.

## Related tools

- [Find duplicate files in folders, even with different names](find-duplicate-files-identical-content-folder-scan.md): `find_duplicate_files`
- [Calculate a SHA-256 or MD5 hash of text](hash-text-sha256-md5-checksum-digest.md): `hash_text`

## Release notes

### Toolset 2, 21 December 2026

- New field `algorithms`: several checksums of the same file, read once.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
