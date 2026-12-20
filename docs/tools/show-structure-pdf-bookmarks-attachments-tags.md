---
title: "List PDF bookmarks, form fields, tags and attachments"
description: "Show the bookmark titles of a PDF, count its form fields, and check whether it is tagged for accessibility or contains attachments."
lang: en
---

[Français](../fr/outils/show-structure-signets-pieces-jointes-balisage.md)

# List PDF bookmarks, form fields, tags and attachments

`show_structure` describes what a PDF contains besides its pages: bookmarks, form fields, tagging and attachments. For a 4-page report, it gives for example three main bookmarks, "Résumé" (Summary), "Ventes" (Sales) and "Conclusion", and flags an attached file. It changes nothing.

`show_structure` is a tool of [Toolset](../toolset.md), in the [Reading a PDF](../toolset.md#reading-a-pdf) family. It runs on your computer, in Claude Code.

## When should you use `show_structure`?

- Read the outline of a long document through its bookmarks.
- Find out whether a PDF is a form to fill in or a plain printed page.
- Check what a merge or a split would lose.

## How do you run `show_structure` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset what are the bookmarks of C:/Documents/rapport.pdf?
/toolset how many fields to fill in are there in C:/Documents/formulaire.pdf?
```

Or call this tool directly by its name:

```text
/toolset show_structure C:/Documents/rapport.pdf
```

## Which parameters does `show_structure` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of the PDF. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `show_structure`

You ask: "Does this report have a table of contents and attached files?"

Parameters sent:

```json
{
  "path": "C:/Documents/rapport.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "show_structure",
  "result": {
    "page_count": 4,
    "top_level_bookmark_count": 3,
    "lower_bookmark_count": 1,
    "form_field_count": 0,
    "is_tagged": false,
    "has_attached_files": true
  },
  "assumptions": [
    "Only the titles of top-level bookmarks are given; those below them are counted."
  ],
  "untrusted_content": {
    "bookmarks": [
      "Résumé",
      "Ventes",
      "Conclusion"
    ]
  }
}
```

Yes: it has three main bookmarks, one lower-level bookmark and at least one attached file. It has no field to fill in and is not tagged.

## Good to know

- Only the titles of the main bookmarks are given. Lower-level bookmarks are counted.
- `is_tagged` means the file declares itself as tagged, not that its tagging is good. It is not an accessibility check.
- The tool says whether there are attachments, without naming them. Their list is in `inspect_all`.

## Frequently asked questions

### What is a tagged PDF?

It is a PDF that describes the role of its content: headings, paragraphs, lists and images. A screen reader uses this to read the document in the right order.

### How do I know whether a PDF contains an attachment?

Check `has_attached_files`: `true` means at least one file is attached to the document. For example, a Factur-X invoice, the e-invoicing format used in France, contains an XML file.

## Related tools

- [Read PDF metadata: author, dates, fonts, size, attachments](inspect-all-pdf-metadata-author-dates.md): `inspect_all`
- [Flatten a filled PDF form so its answers can't be changed](flatten-form-fields-lock-filled-answers-read-only.md): `flatten_form_fields`
- [Extract text from a PDF, all pages or page by page](extract-text-read-pdf-pages.md): `extract_text`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-120-tools)
