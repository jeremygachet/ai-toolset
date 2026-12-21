---
title: "Merge PDF files into one, choosing pages from each file"
description: "Merge several PDFs into one new file, in the order you choose, with a page selection for each. Your original files stay on your computer."
lang: en
---

[Français](../fr/outils/merge-pdfs-fusionner-plusieurs-fichiers.md)

# Merge PDF files into one, choosing pages from each file

`merge_pdfs` joins at least two PDFs into a new file, in the order you give them. You can keep all the pages or choose some from each file. For example, a 6-page contract and a 2-page annex make an 8-page PDF. The source files do not change.

`merge_pdfs` is a tool of [Toolset](../toolset.md), in the [PDF pages](../toolset.md#pdf-pages) family. It runs on your computer, in Claude Code.

## When should you use `merge_pdfs`?

- Send a contract and its annexes as a single file.
- Gather the month's invoices for the accounts.
- Compile a folder from a few pages of several documents.

## How do you run `merge_pdfs` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset merge contrat.pdf and annexe.pdf from C:/Documents into C:/Documents/tout.pdf
/toolset combine pages 1 to 3 of C:/Documents/contrat.pdf and all of C:/Documents/annexe.pdf into C:/Documents/extrait-complet.pdf
```

Or call this tool directly by its name:

```text
/toolset merge_pdfs C:/Documents/contrat.pdf C:/Documents/annexe.pdf C:/Documents/tout.pdf
```

## Which parameters does `merge_pdfs` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `paths` | list: text | Yes | The full paths of the PDFs, in the order you want. At least two are needed. |
| `page_ranges` | list: text | No | The pages to take from each file, with one value per file: `"1-3,5"`, `"last-1"` for the reverse order, `"all"`, `"odd"` (odd pages) or `"even"` (even pages). Default: all pages. |
| `output_path` | text | Yes | The full path of the new PDF. The name ends with `.pdf`, and an existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `merge_pdfs`

You ask: "Combine the contract and its annex into a single PDF."

Parameters sent:

```json
{
  "paths": [
    "C:/Documents/contrat.pdf",
    "C:/Documents/annexe.pdf"
  ],
  "output_path": "C:/Documents/contrat-complet.pdf"
}
```

Answer of the tool:

```json
{
  "operation": "merge_pdfs",
  "result": {
    "page_count": 8,
    "pages_from_each_file": [
      6,
      2
    ]
  },
  "outputs": [
    "C:/Documents/contrat-complet.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"contrat.pdf\" has a title or author. \"annexe.pdf\" has a title or author."
  ]
}
```

The new file has 8 pages: the 6 pages of the contract, then the 2 pages of the annex. The warning reminds you that the title and author of the source files are not carried over.

## Good to know

- The new file loses bookmarks, attachments, links between pages, and properties such as the title and author.
- Form fields keep their look but can no longer be filled in. Electronic signatures are no longer valid.
- An encrypted PDF is refused, even if it opens without a password. The tool names the file concerned.

## Frequently asked questions

### How do I merge only some pages from several PDFs?

Give the pages you want for each file, for example "pages 1 to 3 of the first and all of the second". The tool then expects one selection per file, using `all` for a whole file.

### What size of PDF can I merge?

Each file read can be up to 100 MiB, or 104,857,600 bytes. A larger file is refused. The calculation also stops if it runs longer than 60 seconds.

### Do different page sizes cause a problem?

No, each page keeps its own size: an A4 page and a Letter page can follow each other. To give them the same size, run `resize_pages` on the result afterwards.

## Related tools

- [Split PDF into multiple files by page or page range](split-pdf-cut-into-separate-files.md): `split_pdf`
- [Interleave two PDFs to merge double-sided scans](interleave-pdfs-scan-double-sided-alternate.md): `interleave_pdfs`
- [Change PDF page size to A4, A5, A3 or Letter](resize-pages-change-paper-size-a4-letter.md): `resize_pages`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
