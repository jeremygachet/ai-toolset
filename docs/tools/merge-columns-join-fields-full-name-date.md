---
title: "Merge CSV columns into one: full name, address, date"
description: "Joins two or more columns of a CSV into a new one, with the separator you choose: full name, one-line address, date as YYYY-MM-DD."
lang: en
---

[Français](../fr/outils/merge-columns-fusionner-colonnes-csv.md)

# Merge CSV columns into one: full name, address, date

`merge_columns` joins several columns of a CSV file into a new column, in the order you choose and with the linking text you want. For example, Prénom "Élodie" and Nom "Martin" give "Élodie Martin". If one of the cells is empty, the tool does not leave an extra separator, unless you ask it to.

`merge_columns` is a tool of [Toolset](../toolset.md), in the [CSV tables](../toolset.md#csv-tables) family. It runs on your computer, in Claude Code.

## When should you use `merge_columns`?

- Create a full name from first name and surname for a mail merge.
- Write an address on one line from the street, postcode and town.
- Build a YYYY-MM-DD date from three columns, so that it can be sorted.
- Build a unique ID from a customer code and an order number.

## How do you run `merge_columns` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset join Client and Ville into Libellé, with a dash, in C:/Documents/ventes.csv
/toolset merge Facture and Date with a dash into the Clé column of C:/Documents/factures-dates-francaises.csv
```

Or call this tool directly by its name:

```text
/toolset merge_columns C:/Documents/ventes.csv semicolon Client,Ville " - " Libellé
```

## Which parameters does `merge_columns` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Yes | The separator between cells in the file. The first row is always read as the header row. |
| `columns` | list: text | Yes | At least two columns to join, in the order you want, by their exact name. A column cannot be given twice. |
| `separator` | text | Yes | The text placed between the values: a space, a dash, a comma followed by a space. It can be empty to stick them together. |
| `new_column` | text | Yes | The name of the new column, added at the end of the table. It must differ from the existing names. |
| `drop_originals` | `true` or `false` | No | `true` to remove the original columns. Default: `false`, they stay. |
| `skip_empty` | `true` or `false` | No | `true` to ignore empty cells and their separator. With `false`, "Ada" and an empty cell give "Ada-" if the separator is a dash. Default: `true`. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `merge_columns`

You ask: "Create a column Nom complet from Prénom and Nom, and remove both columns:" followed by a small table you paste.

Parameters sent:

```json
{
  "text": "Prénom;Nom;Ville\nÉlodie;Martin;Nantes\nKarim;;Lille",
  "delimiter": "semicolon",
  "columns": [
    "Prénom",
    "Nom"
  ],
  "separator": " ",
  "new_column": "Nom complet",
  "drop_originals": true
}
```

Answer of the tool:

```json
{
  "operation": "merge_columns",
  "result": {
    "rows": 2,
    "columns": 2
  },
  "assumptions": [
    "The first record was read as the column names.",
    "Empty values are left out together with their separator.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Ville;Nom complet\nNantes;Élodie Martin\nLille;Karim"
}
```

The column "Nom complet" replaces Prénom and Nom. Karim has no surname: his first name stays on its own, without a trailing space.

## Good to know

- Values are joined as they are. The day 3 does not become 03: for a YYYY-MM-DD date, the month and day must already have two digits.
- The tool joins columns of the same file. It does not match two different CSV files.
- If the new column contains the separator of the file, it is put in quotes: this is normal and spreadsheets read it correctly.

## Frequently asked questions

### How do I join first name and surname in a CSV file?

Give the two columns in the order you want, a space as the separator and the name of the new column. To get "Martin, Élodie", reverse the order and use a comma followed by a space.

### How do I turn day, month and year columns into a date that can be sorted?

Join them in the order year, month, day with a dash. 2026, 02 and 03 give 2026-02-03, a format that `sort_filter` sorts as a date.

## Related tools

- [Split a CSV column into several: name, date, reference](split-column-divide-cell-into-parts-csv.md): `split_column`
- [Sort and filter CSV rows by column and condition](sort-filter-order-rows-by-condition-csv.md): `sort_filter`
- [Clean a CSV file: extra spaces, empty rows, N/A values](clean-cells-remove-extra-spaces-empty-rows.md): `clean_cells`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.1.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-128-tools)
