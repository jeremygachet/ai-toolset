---
title: "Compare two PDFs and find the lines that changed"
description: "Compare the text of two versions of a PDF and list the lines removed and added, with their page. For reviewing a contract or quote that has come back."
lang: en
---

[Français](../fr/outils/compare-text-comparer-deux-versions.md)

# Compare two PDFs and find the lines that changed

`compare_text` compares the text of two PDFs line by line and gives each difference with its page number. Between two versions of a contract, it may show that "1200 euros HT" (excluding tax) became "1350 euros HT" on page 3. It does not compare images or layout.

`compare_text` is a tool of [Toolset](../toolset.md), in the [Reading a PDF](../toolset.md#reading-a-pdf) family. It runs on your computer, in Claude Code.

## When should you use `compare_text`?

- Check what a partner has changed in a contract before signing it.
- Compare two versions of a quote or of terms and conditions.
- Check that a PDF exported again still has the same text.

## How do you run `compare_text` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset compare C:/Documents/contrat.pdf and C:/Documents/contrat-v2.pdf
/toolset which lines change between C:/Documents/contrat.pdf and C:/Documents/contrat-v2.pdf? Save the list in C:/Documents/ecarts.json
```

Or call this tool directly by its name:

```text
/toolset compare_text C:/Documents/contrat.pdf C:/Documents/contrat-v2.pdf
```

## Which parameters does `compare_text` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the first PDF, usually the older version. |
| `path_b` | text | Yes | The full path of the second PDF, usually the newer version. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `compare_text`

You ask: "What has changed between these two contracts?"

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "path_b": "C:/Documents/contrat-v2.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "compare_text",
  "result": {
    "same_text": false,
    "removed_lines": 1,
    "added_lines": 1,
    "page_count": 6,
    "page_count_b": 6
  },
  "assumptions": [
    "Only text is compared, line by line: not layout, pictures, page breaks or empty lines. A changed line counts as one removed and one added."
  ],
  "untrusted_content": {
    "changes": [
      {
        "page_a": 3,
        "removed": [
          "Le prix est de 1200 euros HT."
        ],
        "page_b": 3,
        "added": [
          "Le prix est de 1350 euros HT."
        ]
      }
    ]
  }
}
```

Only one line has changed, on page 3: the price goes from 1200 to 1350 euros HT (excluding tax). The old line is in `removed`, the new one in `added`.

## Good to know

- Only text counts. An image, a logo or a drawn signature that changes is not reported.
- A changed line counts as one removed line and one added line. A paragraph whose line breaks have moved may therefore appear in full.
- If either file has no text, such as a scan, the comparison is refused rather than concluding that the files are identical.

## Frequently asked questions

### How do I know whether two PDF contracts are identical?

Check `same_text`: `true` means the text is the same, line by line. To know whether the two files are identical byte for byte, compare their checksums with `checksum_file`.

### Can I compare a signed, scanned PDF with the original?

Not directly, as a scan contains no text. You first need to run it through OCR software, and its reading errors will also appear as differences.

## Related tools

- [Extract text from a PDF, all pages or page by page](extract-text-read-pdf-pages.md): `extract_text`
- [Verify a file's SHA-256 or MD5 checksum](checksum-file-verify-download-hash-sha256-md5.md): `checksum_file`
- [Compare two JSON files and see the differences](compare-json-diff-two-files-changes.md): `compare_json`

## Release notes

### Toolset 2, 21 December 2026

- Faster: each file is read once.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
