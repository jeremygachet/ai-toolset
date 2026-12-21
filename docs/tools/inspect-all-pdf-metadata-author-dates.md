---
title: "Read PDF metadata: author, dates, fonts, size, attachments"
description: "Get the full record of a PDF in a single call: author, title, dates, pages, version, fonts, colours, size and list of attachments."
lang: en
---

[Français](../fr/outils/inspect-all-metadonnees-proprietes-completes.md)

# Read PDF metadata: author, dates, fonts, size, attachments

`inspect_all` gathers in one answer a PDF's information, without giving its text: title, author, dates, pages, version, fonts, colours, size, bookmarks and attachments. For a 2-page appendix, it shows for example that the author is "Exemple SARL" and the format is A4.

`inspect_all` is a tool of [Toolset](../toolset.md), in the [Reading a PDF](../toolset.md#reading-a-pdf) family. It runs on your computer, in Claude Code.

## When should you use `inspect_all`?

- See what information a document reveals before publishing it: author, software, dates.
- Do the first check of a file you have received.
- List the attachments of a PDF, with their name and size.

## How do you run `inspect_all` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset who is the author of C:/Documents/annexe.pdf, and when was it created?
/toolset give me the full record of C:/Documents/rapport.pdf with its attachments
```

Or call this tool directly by its name:

```text
/toolset inspect_all C:/Documents/annexe.pdf
```

## Which parameters does `inspect_all` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the PDF. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `inspect_all`

You ask: "What do we know about this file, annexe.pdf?"

Parameters sent:

```json
{
  "path": "C:/Documents/annexe.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "inspect_all",
  "result": {
    "page_count": 2,
    "page_sizes": [
      {
        "pages": "1-2",
        "format": "A4",
        "orientation": "portrait",
        "width_mm": 210,
        "height_mm": 297,
        "width_pt": 595.28,
        "height_pt": 841.89,
        "rotation": 0
      }
    ],
    "version": {
      "header_version": "1.7",
      "effective_version": "1.7",
      "is_encrypted": false,
      "has_eof_marker": true,
      "is_linearized": false,
      "has_xref_stream": false,
      "file_size_bytes": 1919
    },
    "created": "2026-12-01T09:00:00.000Z",
    "modified": "2026-12-01T09:00:00.000Z",
    "structure": {
      "page_count": 2,
      "top_level_bookmark_count": 0,
      "lower_bookmark_count": 0,
      "form_field_count": 0,
      "is_tagged": false,
      "has_attached_files": false
    },
    "fonts": {
      "font_count": 1,
      "not_embedded_count": 1
    },
    "color_spaces": {
      "color_space_count": 1
    },
    "file_size": {
      "total_file_bytes": 1919,
      "is_approximate": false,
      "categories": [
        {
          "category": "Other Objects",
          "bytes": 554,
          "percent": 28.9
        },
        {
          "category": "Structure & Pages",
          "bytes": 506,
          "percent": 26.4
        },
        {
          "category": "Header, XRef & Trailer",
          "bytes": 409,
          "percent": 21.3
        },
        {
          "category": "Page Content & Streams",
          "bytes": 369,
          "percent": 19.2
        },
        {
          "category": "Fonts",
          "bytes": 81,
          "percent": 4.2
        }
      ]
    },
    "attached_file_count": 0
  },
  "assumptions": [
    "Sizes are those of the page as readers show it, turned and cropped. Names such as A4 allow a difference of 6 pt (2 mm).",
    "Fonts that only form fields or comments use are not listed.",
    "What a page draws without choosing a colour is black in DeviceGray, and is not listed. Comments and form fields are not read. \"Page Resource\" means that the page declares the colour space, used or not.",
    "Dates are given in UTC."
  ],
  "untrusted_content": {
    "properties": {
      "title": "Annexe",
      "author": "Exemple SARL",
      "creator": "pdf-lib (https://github.com/Hopding/pdf-lib)",
      "producer": "pdf-lib (https://github.com/Hopding/pdf-lib)"
    },
    "fonts": [
      {
        "name": "Helvetica",
        "type": "Type1",
        "embedded": false,
        "subset": false,
        "pages": "1-2"
      }
    ],
    "color_spaces": [
      {
        "name": "DeviceRGB",
        "found_in": [
          "Vector Operator"
        ],
        "pages": "1-2"
      }
    ],
    "bookmarks": [],
    "attached_files": []
  }
}
```

The appendix has 2 A4 pages. Its author is Exemple SARL, and it is dated 1 December 2026. It is not encrypted, has no attachment and uses a font that is not embedded.

## Good to know

- The title, author and dates are those the file declares. Anyone can change them, so they are not proof.
- Dates are in Coordinated Universal Time (UTC). Add one or two hours to get Paris time.
- An encrypted PDF is refused, even if it opens without a password. To check, use `show_version`.
- The content of attachments is never shown. Beyond 20 different page formats, the list is cut: use `page_sizes` instead.

## Frequently asked questions

### How do I find the author of a PDF?

Look at `properties` in the answer: the `author` field appears there if the file contains it. It often reflects the name set in the creating software, which is not always the name of the person who wrote the text.

### How do I remove the metadata from a PDF?

`inspect_all` shows them but does not erase them. A copy made with `extract_pages` on all the pages drops the title and author, but it also loses the bookmarks and attachments. Then check the result with `inspect_all`.

## Related tools

- [List PDF bookmarks, form fields, tags and attachments](show-structure-pdf-bookmarks-attachments-tags.md): `show_structure`
- [Check a PDF's version and whether it is password-protected](show-version-pdf-format-encryption-check.md): `show_version`
- [PDF page count, paper size and orientation](page-sizes-pdf-count-format-orientation.md): `page_sizes`

## Release notes

### Toolset 2, 21 December 2026

- Faster: each file is read once.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
