---
title: "Find duplicate files in folders, even with different names"
description: "Finds files with identical content in one or more folders, even under different names, and works out the space to recover. Nothing is deleted."
lang: en
---

[Français](../fr/outils/find-duplicate-files-trouver-fichiers-en-double.md)

# Find duplicate files in folders, even with different names

`find_duplicate_files` finds files with strictly identical content in folders, even if they have different names or dates. It groups them, counts the extra copies and works out the space they take up. For example, `compte-rendu.txt` and `copie.txt`, each 238 bytes, form a group with 238 bytes to recover. The tool deletes nothing.

`find_duplicate_files` is a tool of [Toolset](../toolset.md), in the [File checksums and duplicates](../toolset.md#file-checksums-and-duplicates) family. It runs on your computer, in Claude Code.

## When should you use `find_duplicate_files`?

- Sort out a Downloads folder or a shared team drive full of copies.
- Check whether photos or documents already exist in a backup.
- Estimate the space you could free up before a big clear-out.

## How do you run `find_duplicate_files` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset find the duplicate files in C:/Documents/dossier
/toolset search for duplicates in C:/Documents and all its subfolders
/toolset do contrat.pdf and contrat-v2.pdf in C:/Documents have the same content?
```

Or call this tool directly by its name:

```text
/toolset find_duplicate_files C:/Documents/dossier
```

## Which parameters does `find_duplicate_files` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `paths` | list: text | Yes | The full paths of the folders and files to compare. You can give several: they are all compared together. |
| `recursive` | `true` or `false` | No | `true` to search subfolders too. Default: `false`. |
| `cursor` | whole number | No | The next part of a long list: use the `next_cursor` value from the previous response. Claude handles this for you. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `find_duplicate_files`

You ask: "Find the duplicate files in C:/Documents/dossier."

Parameters sent:

```json
{
  "paths": [
    "C:/Documents/dossier"
  ]
}
```

Answer of the tool:

```json
{
  "operation": "find_duplicate_files",
  "result": {
    "files_compared": 3,
    "groups_of_duplicates": 1,
    "extra_copies": 1,
    "reclaimable_bytes": 238
  },
  "assumptions": [
    "Files are duplicates when their content is the same (size, then SHA-256). Names and dates do not count."
  ],
  "untrusted_content": {
    "groups": [
      {
        "group": 1,
        "copies": 2,
        "bytes_each": 238,
        "files": [
          "C:/Documents/dossier/compte-rendu.txt",
          "C:/Documents/dossier/copie.txt"
        ]
      }
    ]
  }
}
```

Out of 3 files, two have the same content: `compte-rendu.txt` and `copie.txt`. Keeping just one frees 238 bytes.

## Good to know

- Only content identical down to the byte counts. A resized photo, or a document re-saved in another format, is not a duplicate.
- Files and folders whose name begins with a dot, and those that may contain passwords or keys, are not read. Symbolic links are not followed.
- Empty files are listed separately and do not count as duplicates.
- The calculation stops after 60 seconds. For a very large folder, work subfolder by subfolder.

## Frequently asked questions

### How does the tool know that two files are identical?

It first compares their sizes, then the SHA-256 checksum of their contents. Names and dates do not count.

### Which of the duplicates should I keep?

Their content is the same, so choose by location and name. Before deleting a copy, check that no program or shortcut uses it in that place.

### How do I compare two folders to find the files they share?

Give both folders in the same request. The groups show the files present on both sides, with their full paths, but also the copies located in the same folder.

## Related tools

- [Verify a file's SHA-256 or MD5 checksum](checksum-file-verify-download-hash-sha256-md5.md): `checksum_file`
- [Remove duplicate rows from a CSV file, or mark them](handle-duplicates-remove-repeated-rows-csv.md): `handle_duplicates`
- [Compare two PDFs and find the lines that changed](compare-text-pdf-changed-lines-versions.md): `compare_text`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-118-tools)
