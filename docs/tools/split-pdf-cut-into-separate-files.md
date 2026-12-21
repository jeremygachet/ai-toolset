---
title: "Split PDF into multiple files by page or page range"
description: "Cut a PDF into several files: one per page, one every 2 or 10 pages, or by your ranges such as 1-3 and 4-6. The original file stays intact."
lang: en
---

[Français](../fr/outils/split-pdf-couper-fichier-plusieurs.md)

# Split PDF into multiple files by page or page range

`split_pdf` cuts a PDF into several new files: one per page, one every N pages, or one for each range you give. A 6-page contract cut every 2 pages gives 3 files, named after the original with a number and the pages they contain.

`split_pdf` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `split_pdf`?

- Separate a batch of scanned documents in a row, when each has the same number of pages.
- Isolate each chapter or article of a long document.
- Get one file per page to sort payslips or certificates.

## How do you run `split_pdf` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset split C:/Documents/contrat.pdf every 2 pages, into C:/Documents
/toolset split C:/Documents/contrat.pdf into two files, pages 1 to 3 and 4 to 6, in C:/Documents/dossier
/toolset make one file per page from C:/Documents/annexe.pdf, in C:/Documents
```

Or call this tool directly by its name:

```text
/toolset split_pdf C:/Documents/contrat.pdf every_n 2 C:/Documents
```

## Which parameters does `split_pdf` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | No | The full path of the PDF to split. |
| `paths` | list: text | No | Instead of `path`: from 2 to 50 full paths of PDF files, each split with the same settings into the same folder (`output_path`). Give `path` or `paths`, not both. |
| `split_mode` | `ranges`, `every_n`, `single_pages` | Yes | How to split: `ranges` follows your page ranges, `every_n` cuts at regular intervals, `single_pages` makes one file per page. |
| `page_ranges` | list: text | No | Only with `ranges`, and required in that case: one range per new file, such as `["1-2","3,5-last"]`. A comma stays inside the same file. |
| `pages_per_file` | whole number | No | Only with `every_n`, and required in that case: the number of pages in each file. The last one may have fewer. |
| `output_path` | text | Yes | The full path of a folder that already exists. The new files are created there. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `split_pdf`

You ask: "Split the contract every 2 pages."

Parameters sent:

```json
{
  "path": "C:/Documents/contrat.pdf",
  "split_mode": "every_n",
  "pages_per_file": 2,
  "output_path": "C:/Documents"
}
```

Answer of the tool:

```json
{
  "operation": "split_pdf",
  "result": {
    "file_count": 3,
    "pages_in_each_file": [
      2,
      2,
      2
    ]
  },
  "outputs": [
    "C:/Documents/contrat-01-pages-1-2.pdf",
    "C:/Documents/contrat-02-pages-3-4.pdf",
    "C:/Documents/contrat-03-pages-5-6.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

The 6-page contract gives 3 files of 2 pages each. Their names show the pages they contain.

## Good to know

- The tool chooses the file names. If one of them already exists in the folder, it creates none of them.
- With ranges, it flags pages left out and pages used more than once.
- The new files lose bookmarks, attachments and properties. Forms can no longer be filled in and signatures are no longer valid.
- With `paths`, the same split is applied to every file and the new files go to the same folder. Their names start with the name of each input file.

## Frequently asked questions

### How do I split a PDF into two?

Give two ranges, for example "pages 1 to 3 and 4 to 6". You get one file for each range, and the tool warns you if a page is in neither.

### Can I split a PDF by file size in MB?

No, `split_pdf` only counts pages. To see what makes a file heavy, use `analyze_file_size`, then choose the pages to split.

## Related tools

- [Extract pages from PDF, including odd and even pages](extract-pages-keep-selected-ranges-odd-even.md): `extract_pages`
- [Merge PDF files into one, choosing pages from each file](merge-pdfs-combine-files-select-pages.md): `merge_pdfs`
- [PDF too large? Find what takes up the most space](analyze-file-size-pdf-too-heavy-what-weighs.md): `analyze_file_size`

## Release notes

### Toolset 2, 21 December 2026

- New field `paths`: several PDF files in one call.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
