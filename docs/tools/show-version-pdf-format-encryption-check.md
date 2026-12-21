---
title: "Check a PDF's version and whether it is password-protected"
description: "Read the PDF format version (1.4, 1.7, 2.0), check whether the file is encrypted, looks cut off, and is set up for fast display on the web."
lang: en
---

[Français](../fr/outils/show-version-version-fichier-protege.md)

# Check a PDF's version and whether it is password-protected

`show_version` reads the PDF format version of a file and says whether it is encrypted, meaning protected. It also checks the end-of-file marker and gives the size in bytes. For example, a contract may be version 1.7, unencrypted, weighing 4,037 bytes.

`show_version` is a tool of [Toolset](../toolset.md), in the [Reading a PDF](../toolset.md#reading-a-pdf) family. It runs on your computer, in Claude Code.

## When should you use `show_version`?

- Check that a file meets the version required by a portal or a printer.
- Find out why another tool refuses a PDF: encryption or a cut-off file.
- Check a download that seems incomplete.

## How do you run `show_version` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what version is C:/Documents/contrat.pdf?
/toolset is C:/Documents/contrat.pdf password-protected?
```

Or call this tool directly by its name:

```text
/toolset show_version C:/Documents/contrat.pdf
```

## Which parameters does `show_version` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the PDF. A file protected by a password is accepted, and the tool does not ask for that password. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `show_version`

You ask: "Is this contract protected, and what version is it?"

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "show_version",
  "result": {
    "header_version": "1.7",
    "effective_version": "1.7",
    "is_encrypted": false,
    "has_eof_marker": true,
    "is_linearized": false,
    "has_xref_stream": false,
    "file_size_bytes": 4037
  }
}
```

The file is version 1.7 and is not encrypted. Its end-of-file marker is present.

## Good to know

- `is_encrypted` can be `true` for a file that opens without a password but whose printing or copying is restricted.
- `header_version` is the version written at the start of the file. `effective_version` is the one that counts, as a PDF can declare a more recent version inside.
- The tool does not check PDF/A compliance, and does not remove any protection.

## Frequently asked questions

### What is the latest version of the PDF format?

It is PDF 2.0, described in the ISO 32000-2 standard. Version 1.7, described in ISO 32000-1, is still very common.

### What does "linearised" mean for a PDF?

A linearised PDF is organised so that its first page can be shown in a browser before the download is complete. `is_linearized` shows whether it is.

## Related tools

- [Read PDF metadata: author, dates, fonts, size, attachments](inspect-all-pdf-metadata-author-dates.md): `inspect_all`
- [List PDF bookmarks, form fields, tags and attachments](show-structure-pdf-bookmarks-attachments-tags.md): `show_structure`
- [Verify a file's SHA-256 or MD5 checksum](checksum-file-verify-download-hash-sha256-md5.md): `checksum_file`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
