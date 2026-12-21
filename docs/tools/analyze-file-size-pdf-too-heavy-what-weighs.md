---
title: "PDF too large? Find what takes up the most space"
description: "Find what weighs down a PDF: images, fonts, attachments or page content, in bytes and as a share of the file, before reducing it."
lang: en
---

[Français](../fr/outils/analyze-file-size-pdf-trop-lourd-analyser-poids.md)

# PDF too large? Find what takes up the most space

`analyze_file_size` shares the weight of a PDF between its images, fonts, attachments, page content and file structure. Each part is given in bytes and as a percentage. So you can see whether a file that is too heavy for an email is heavy because of its photos or for another reason.

`analyze_file_size` is a tool of [Toolset](../toolset.md), in the [Reading a PDF](../toolset.md#reading-a-pdf) family. It runs on your computer, in Claude Code.

## When should you use `analyze_file_size`?

- Understand why a PDF exceeds an email attachment limit.
- Decide whether to reduce the images or remove a forgotten attachment.
- Compare the weight of fonts and content in a document template.

## How do you run `analyze_file_size` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what takes up space in C:/Documents/rapport.pdf?
/toolset what percentage of the weight of C:/Documents/contrat.pdf comes from fonts?
```

Or call this tool directly by its name:

```text
/toolset analyze_file_size C:/Documents/rapport.pdf
```

## Which parameters does `analyze_file_size` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the PDF to analyse. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `analyze_file_size`

You ask: "Why is this report so heavy?"

Parameters sent:

```json
{
  "path": "C:/Documents/rapport.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "analyze_file_size",
  "result": {
    "total_file_bytes": 11625,
    "is_approximate": false,
    "categories": [
      {
        "category": "Images",
        "bytes": 7272,
        "percent": 62.6
      },
      {
        "category": "Other Objects",
        "bytes": 1177,
        "percent": 10.1
      },
      {
        "category": "Structure & Pages",
        "bytes": 1101,
        "percent": 9.5
      },
      {
        "category": "Page Content & Streams",
        "bytes": 912,
        "percent": 7.8
      },
      {
        "category": "Header, XRef & Trailer",
        "bytes": 867,
        "percent": 7.5
      },
      {
        "category": "Embedded Files",
        "bytes": 215,
        "percent": 1.8
      },
      {
        "category": "Fonts",
        "bytes": 81,
        "percent": 0.7
      }
    ]
  }
}
```

Images take up 62.6% of the file: 7,272 bytes out of 11,625. The attachment (`Embedded Files`) accounts for only 1.8%.

## Good to know

- The tool measures but does not compress the file.
- When `is_approximate` is `true`, some objects are stored in compressed groups in the file and measured uncompressed. The parts may then add up to more than the file size, and a warning says so.
- Images are counted together: the tool does not say which one is the heaviest.

## Frequently asked questions

### How do I reduce the size of a PDF?

Start by finding the heaviest part. If it is the images, export the document again at a lower resolution. If it is unneeded pages, remove them with `delete_pages`. `analyze_file_size` does not change the file.

### What does "Header, XRef & Trailer" refer to in the result?

It is the technical part of the PDF: its header, the table that locates each object, and the end of the file. In a very small document it weighs a lot, in proportion.

## Related tools

- [Check the fonts in a PDF and whether they are embedded](list-fonts-pdf-typefaces-embedded-check.md): `list_fonts`
- [List PDF bookmarks, form fields, tags and attachments](show-structure-pdf-bookmarks-attachments-tags.md): `show_structure`
- [Delete pages from PDF without changing the original](delete-pages-remove-unwanted-keep-original.md): `delete_pages`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
