---
title: "Flatten a filled PDF form so its answers can't be changed"
description: "Turn the filled fields of a PDF form into fixed page content: answers stay visible and the fields can no longer be changed."
lang: en
---

[Français](../fr/outils/flatten-form-fields-aplatir-formulaire-rempli.md)

# Flatten a filled PDF form so its answers can't be changed

`flatten_form_fields` flattens a PDF form: the value of each field is drawn onto the page, then the field is removed. The result reads as before, but you can no longer click in a box to change the answer. The copy is a new file, and the original form stays editable.

`flatten_form_fields` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `flatten_form_fields`?

- Send a completed form without answers being changed by mistake.
- Archive a registration or request in its final state.
- Prepare a form before changing its size or putting several pages on a sheet.

## How do you run `flatten_form_fields` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset flatten the form C:/Documents/formulaire.pdf into C:/Documents/inscription.pdf
/toolset flatten C:/Documents/formulaire.pdf so the answers can no longer be changed, into C:/Documents/formulaire-final.pdf
```

Or call this tool directly by its name:

```text
/toolset flatten_form_fields C:/Documents/formulaire.pdf C:/Documents/inscription.pdf
```

## Which parameters does `flatten_form_fields` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the PDF form, already filled in. |
| `output_path` | text | No | The full path of the new PDF, whose name ends with `.pdf`. An existing file is never replaced. Only with `path`: with `paths`, use `output_folder`. |
| `paths` | list: text | No | Instead of `path` and `output_path`: from 2 to 50 full paths of PDF files, each made into its own new file with the same settings. Give `path` or `paths`, not both. A file that fails does not stop the others. |
| `output_folder` | text | No | With `paths`: the full path of a folder that already exists. Each new file has the name of its input plus `suffix`, and never replaces a file. |
| `suffix` | text | No | With `paths`: the text added to each name before `.pdf`. Default: `-out`. For `rapport.pdf` and `-p1`, the new file is `rapport-p1.pdf`. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `flatten_form_fields`

You ask: "Flatten this form so nobody changes the answers."

Parameters sent:

```json
{
  "path": "C:/Documents/formulaire.pdf",
  "output_path": "C:/Documents/formulaire-fige.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "flatten_form_fields",
  "result": {
    "page_count": 1,
    "flattened_field_count": 1,
    "left_out_count": 0
  },
  "outputs": [
    "C:/Documents/formulaire-fige.pdf"
  ],
  "assumptions": [
    "Comments are not flattened: they stay as they are."
  ],
  "warnings": [
    "Signatures in the file are no longer valid."
  ]
}
```

The form had one field, filled in with "Marie Leroy". That name is now part of the page, and no field was left out.

## Good to know

- Flattening is not protecting: editing software can still change the page itself.
- Hidden fields, passwords and empty signature fields are not drawn. The tool gives their name and the reason.
- Comments stay as comments. An electronic signature is no longer valid in the copy.
- Several files at once: give `paths` with `output_folder` and, if you want, `suffix`. Each file is made into its own new file and has its own answer.

## Frequently asked questions

### How do I make a PDF form non-editable?

Flatten it: the answers become fixed content and the fields disappear. Keep the original if you may need to correct it later, because the operation cannot be undone in the copy.

### Can this tool fill in a PDF form?

No, it only locks the values already entered. Fill in the form in your PDF reader, save it, then run `flatten_form_fields`.

## Related tools

- [List PDF bookmarks, form fields, tags and attachments](show-structure-pdf-bookmarks-attachments-tags.md): `show_structure`
- [Change PDF page size to A4, A5, A3 or Letter](resize-pages-change-paper-size-a4-letter.md): `resize_pages`
- [Put 2, 4, 6 or 9 PDF pages on one sheet to save paper](tile-pages-on-sheets-n-up-printing-paper-saving.md): `tile_pages_on_sheets`

## Release notes

### Toolset 2, 21 December 2026

- New fields `paths`, `output_folder` and `suffix`: several PDF files in one call, with the new files in a folder or named with a suffix.
- Faster: the PDF file is opened once and handed to the engine.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
