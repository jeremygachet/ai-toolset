---
title: "Turn CSV or JSON into SQL INSERT or IN lists"
description: "Turns CSV or JSON rows into INSERT statements, or a list of values into an IN clause, for PostgreSQL, MySQL, SQLite and SQL Server. It never runs the SQL."
lang: en
---

[Français](../fr/outils/data-to-sql-csv-json-vers-sql-insert.md)

# Turn CSV or JSON into SQL INSERT or IN lists

`data_to_sql` writes SQL from data. With `insert`, it turns the rows of a CSV or JSON file into INSERT statements, with batches of rows and, if you ask, a CREATE TABLE. With `in_list`, it turns values separated by commas, tabs or lines into a `WHERE column IN (...)` clause. It never runs the SQL.

`data_to_sql` is a tool of [Toolset](../toolset.md), in the [SQL](../toolset.md#sql) family. It runs on your computer, in Claude Code.

## When should you use `data_to_sql`?

- Load a CSV export into a table, with the INSERT statements written for you.
- Turn a column of identifiers copied from a spreadsheet into an IN list.
- Prepare the same data for another database by changing only the dialect.

## How do you run `data_to_sql` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset turn C:/Documents/ventes.csv into INSERTs for the table sales
/toolset write WHERE id IN (...) for 12, 15, 18
/toolset make a CREATE TABLE and the INSERTs for C:/Documents/commandes.json in SQLite
```

Or call this tool directly by its name:

```text
/toolset data_to_sql insert C:/Documents/ventes.csv postgresql sales
```

## Which parameters does `data_to_sql` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | No | The CSV or JSON rows for `insert`, or the values for `in_list`, if short. Give exactly one of `text`, `path`, `texts` and `paths`. |
| `path` | text | No | The full path of the file that holds the data, instead of `text`. |
| `texts` | list: text | No | Only with `insert`: from 1 to 100 contents, written into one table. Instead of `text`. |
| `paths` | list: text | No | Only with `insert`: from 1 to 100 full paths of files, written into one table. Instead of `path`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file or files, only with `path` or `paths`. Default: `utf-8`. |
| `kind` | `insert`, `in_list` | Yes | `insert`: INSERT statements from the rows of a CSV or JSON content. `in_list`: an IN (...) list from values separated by commas, tabs or lines. |
| `dialect` | `standard`, `postgresql`, `mysql`, `sqlite`, `transactsql` | No | The SQL language: `standard` (read like PostgreSQL), `postgresql`, `mysql`, `sqlite` or `transactsql` (SQL Server). Default: `standard`. |
| `table` | text | No | `insert`: the table, such as `public.users`. Default: `records`. |
| `batch_size` | whole number | No | `insert`: the number of rows in one INSERT, from 1 to 1,000. Default: 100. SQL Server accepts at most 1,000. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | No | `insert`, CSV: what separates the cells: `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space` or `auto`. Default: `auto`. |
| `has_header` | `true` or `false` | No | `insert`, CSV: `true` if the first row holds the column names. Default: `true`. With `false`, the columns are called `col_1`, `col_2`... |
| `columns` | list: text | No | `insert`: only these columns, in this order. |
| `rename` | object | No | `insert`: new names for columns, as `{"old":"new"}`. |
| `types` | `auto`, `text` | No | `insert`, CSV: `auto` (default) reads numbers, `true`, `false` and empty cells; `text` keeps every cell as text. |
| `include_create_table` | `true` or `false` | No | `insert`: `true` to also write a CREATE TABLE, with types guessed from the data. |
| `column` | text | No | `in_list`: the column, to write `WHERE column IN (...)`. |
| `not_in` | `true` or `false` | No | `in_list`: `true` to write NOT IN. |
| `value_type` | `auto`, `text`, `number` | No | `in_list`: `auto` (default) writes numbers bare when all values are numbers, `text` quotes all, `number` writes all bare. |
| `unique` | `true` or `false` | No | `in_list`: `true` to drop repeated values. |
| `multiline` | `true` or `false` | No | `in_list`: `true` to write one value on each line. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `data_to_sql`

You ask: "Turn C:/Documents/ventes.csv into INSERT statements for the table sales in PostgreSQL, and keep only the client and the city."

Parameters sent:

```json
{
  "kind": "insert",
  "path": "C:/Documents/ventes.csv",
  "table": "sales",
  "dialect": "postgresql",
  "columns": [
    "Client",
    "Ville"
  ]
}
```

Answer of the tool:

```json
{
  "operation": "data_to_sql",
  "result": {
    "kind": "insert",
    "dialect": "postgresql",
    "rows": 5,
    "statements": 1
  },
  "assumptions": [
    "In CSV, empty cells and the word null become NULL, true and false become booleans, whole and decimal numbers of up to 15 digits become numbers, and every other cell is text. Use types text to keep every cell as text."
  ],
  "warnings": [
    "SQL tools only read and rewrite text. They do not run the SQL and do not see your database, so they cannot prove that a query is correct or safe. Read the result, send values as parameters from your program, and test on a copy of the data before you run it on real data."
  ],
  "untrusted_content": "INSERT INTO \"sales\" (\"Client\", \"Ville\") VALUES\n  ('Durand', 'Lyon'),\n  ('Lefèvre', 'Orléans'),\n  ('Durand', 'Lyon'),\n  ('Martin', 'Nîmes'),\n  ('Petit', 'Paris');"
}
```

The 5 rows are in one INSERT statement, with the two columns that you chose. The names are quoted the PostgreSQL way and the accents are kept.

## Good to know

- The tool only writes text. It never runs the SQL, and the guessed types of a CREATE TABLE are a start, not a design.
- In a CSV, empty cells and the word `null` become NULL, `true` and `false` become booleans, and whole or decimal numbers of up to 15 digits become numbers. Use `types` `text` to keep every cell as text. A number such as `1200,50` with a decimal comma stays text.
- A phone number or a code with a leading zero must stay text: use `types` `text`, or it can lose its zero.
- SQL Server accepts at most 1,000 rows in one INSERT. A longer list of values in an IN clause may also be refused by some databases.
- Check the INSERT statements on a copy of the table before you run them on real data.

## Frequently asked questions

### Does the tool load the data into my database?

No. It only writes the SQL text. You run it yourself, after you read it, on the database of your choice.

### Can it write the statements for another database?

Yes. Change `dialect`: the names are quoted and the values written as the chosen database needs.

### How do I write an IN list from a column of a spreadsheet?

Copy the column, give it as `text` with `kind` `in_list` and the name of the column. The values are read from lines, tabs or commas.

## Related tools

- [Quote SQL names and values for your database](quote-sql-sql-quote-names-and-values.md): `quote_sql`
- [Replace values in SQL with placeholders](parameterize-sql-sql-parameterize-placeholders.md): `parameterize_sql`
- [Convert CSV to JSON and keep leading zeros in codes](csv-to-json-table-rows-as-objects-ndjson.md): `csv_to_json`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

### Toolset 2, 21 December 2026

- New tool.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
