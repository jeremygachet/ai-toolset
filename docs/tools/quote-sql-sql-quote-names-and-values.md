---
title: "Quote SQL names and values for your database"
description: "Quotes table and column names and writes text values with the right escapes for PostgreSQL, MySQL, SQLite and SQL Server. Up to 1,000 items, never run."
lang: en
---

[Français](../fr/outils/quote-sql-sql-entre-guillemets-noms-valeurs.md)

# Quote SQL names and values for your database

`quote_sql` quotes SQL names and values the way your database needs. A name such as `public.users` becomes `"public"."users"` in PostgreSQL and `` `public`.`users` `` in MySQL. A text such as `O'Brien` becomes `'O''Brien'`. It handles up to 1,000 items at once and never runs the SQL.

`quote_sql` is a tool of [Toolset](../toolset.md), in the [SQL](../toolset.md#sql) family. It runs on your computer, in Claude Code.

## When should you use `quote_sql`?

- Write a table or column name that is a reserved word, such as `order`, or that has a space or a capital.
- Put a value with a quote or a backslash into a script that you write by hand.
- Quote a whole column of names or values copied from a file, one for each line.

## How do you run `quote_sql` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset quote the names public.users and order for PostgreSQL
/toolset write O'Brien, 42 and null as SQL values for MySQL
/toolset quote every line of C:/Documents/colonnes.txt as column names for SQL Server
```

Or call this tool directly by its name:

```text
/toolset quote_sql postgresql
```

## Which parameters does `quote_sql` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `dialect` | `standard`, `postgresql`, `mysql`, `sqlite`, `transactsql` | No | The SQL language: `standard` (read like PostgreSQL), `postgresql`, `mysql`, `sqlite` or `transactsql` (SQL Server). Default: `standard`. |
| `identifiers` | list: text | No | From 1 to 1,000 names of tables and columns, such as `public.users`. |
| `values` | list: text, number or other value | No | From 1 to 1,000 values: text, numbers, true or false, null, and objects or lists (written as JSON text). |
| `text` | text | No | Instead of `identifiers` or `values`: one name or one value on each line. Needs `lines_as`. |
| `path` | text | No | The full path of a file with one name or one value on each line, instead of `text`. Needs `lines_as`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `lines_as` | `identifiers`, `values` | No | What the lines of `text` or `path` are: `identifiers` or `values`. |
| `split_dots` | `true` or `false` | No | `true` to quote `schema.table` as two names. Default: `true`. Give `false` for a name that holds a dot. |
| `value_type` | `auto`, `text`, `number`, `boolean`, `timestamp`, `bytes_hex` | No | How to read every value: `auto` (default, by its type), `text`, `number`, `boolean`, `timestamp` (ISO 8601 text) or `bytes_hex` (hexadecimal text). A number written as text stays exact. |
| `output_path` | text | No | The full path of a new file for the result. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `quote_sql`

You ask: "Quote the names public.users and order, and the values O'Brien, 42 and null, for PostgreSQL."

Parameters sent:

```json
{
  "dialect": "postgresql",
  "identifiers": [
    "public.users",
    "order"
  ],
  "values": [
    "O'Brien",
    42,
    null
  ]
}
```

Answer of the tool:

```json
{
  "operation": "quote_sql",
  "result": {
    "dialect": "postgresql",
    "identifiers": 2,
    "values": 3
  },
  "assumptions": [
    "Names are quoted the PostgreSQL way, and a dot separates schema and table. The longest name is 63 bytes."
  ],
  "warnings": [
    "SQL tools only read and rewrite text. They do not run the SQL and do not see your database, so they cannot prove that a query is correct or safe. Read the result, send values as parameters from your program, and test on a copy of the data before you run it on real data.",
    "Writing values into the text by hand is the way that OWASP advises against: quoting can be done wrong, and one missed value is an injection. Send values as parameters (parameterize_sql shows how) and use this for names, which cannot be parameters."
  ],
  "untrusted_content": {
    "identifiers": [
      "\"public\".\"users\"",
      "\"order\""
    ],
    "values": [
      "'O''Brien'",
      "42",
      "NULL"
    ]
  }
}
```

Each name is quoted in two parts at the dot, and `order`, a reserved word, is quoted too. The apostrophe in O'Brien is doubled, the number stays bare and the empty value becomes `NULL`.

## Good to know

- Writing values into the text by hand is the way that OWASP advises against: one missed value is an injection. Send values as parameters (`parameterize_sql` shows how) and use this tool for names, which cannot be parameters.
- Give the right `dialect`: each database quotes names and escapes text in its own way, and has its own longest name.
- The tool only writes text. It never runs the SQL and does not know your tables.
- Give `identifiers` or `values`, or `text` or `path` with `lines_as`, not several of them.

## Frequently asked questions

### Does quoting protect me against SQL injection?

Only partly. Quoting a name from a fixed list is fine. For a value that comes from a user, send it as a parameter, because one missed value is enough for an injection.

### Why are names quoted differently in each database?

PostgreSQL and SQLite use double quotes, MySQL uses backticks and SQL Server uses square brackets. The tool uses the style of the dialect that you choose.

### What happens to a number that is written as text?

With `auto`, it stays exact: the digits are not rounded. Use `value_type` `text` if you want it quoted as text.

## Related tools

- [Replace values in SQL with placeholders](parameterize-sql-sql-parameterize-placeholders.md): `parameterize_sql`
- [Turn CSV or JSON into SQL INSERT or IN lists](data-to-sql-csv-json-to-sql-insert.md): `data_to_sql`
- [Check SQL for errors, risky and slow writing](check-sql-sql-checker-syntax-risky-queries.md): `check_sql`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

### Toolset 2, 21 December 2026

- New tool.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
