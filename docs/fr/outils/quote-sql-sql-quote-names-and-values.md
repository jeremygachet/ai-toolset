---
title: "Quote SQL names and values for your database"
description: "Quotes table and column names and writes text values with the right escapes for PostgreSQL, MySQL, SQLite and SQL Server. Up to 1,000 items, never run."
lang: fr
---

[English](../../tools/quote-sql-sql-quote-names-and-values.md)

# Quote SQL names and values for your database

`quote_sql` quotes SQL names and values the way your database needs. A name such as `public.users` becomes `"public"."users"` in PostgreSQL and `` `public`.`users` `` in MySQL. A text such as `O'Brien` becomes `'O''Brien'`. It handles up to 1,000 items at once and never runs the SQL.

Outil `quote_sql` de [Toolset](../toolset.md), famille [SQL](../toolset.md#sql). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `quote_sql` ?

- Write a table or column name that is a reserved word, such as `order`, or that has a space or a capital.
- Put a value with a quote or a backslash into a script that you write by hand.
- Quote a whole column of names or values copied from a file, one for each line.

## Comment lancer `quote_sql` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset quote the names public.users and order for PostgreSQL
/toolset write O'Brien, 42 and null as SQL values for MySQL
/toolset quote every line of C:/Documents/colonnes.txt as column names for SQL Server
```

Ou appelle cet outil directement par son nom :

```text
/toolset quote_sql postgresql
```

## Quels paramètres donner à `quote_sql` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `dialect` | `standard`, `postgresql`, `mysql`, `sqlite`, `transactsql` | Non | The SQL language: `standard` (read like PostgreSQL), `postgresql`, `mysql`, `sqlite` or `transactsql` (SQL Server). Default: `standard`. |
| `identifiers` | liste : texte | Non | From 1 to 1,000 names of tables and columns, such as `public.users`. |
| `values` | liste : texte, nombre ou autre valeur | Non | From 1 to 1,000 values: text, numbers, true or false, null, and objects or lists (written as JSON text). |
| `text` | texte | Non | Instead of `identifiers` or `values`: one name or one value on each line. Needs `lines_as`. |
| `path` | texte | Non | The full path of a file with one name or one value on each line, instead of `text`. Needs `lines_as`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | The encoding of the file, only with `path`. Default: `utf-8`. |
| `lines_as` | `identifiers`, `values` | Non | What the lines of `text` or `path` are: `identifiers` or `values`. |
| `split_dots` | `true` ou `false` | Non | `true` to quote `schema.table` as two names. Default: `true`. Give `false` for a name that holds a dot. |
| `value_type` | `auto`, `text`, `number`, `boolean`, `timestamp`, `bytes_hex` | Non | How to read every value: `auto` (default, by its type), `text`, `number`, `boolean`, `timestamp` (ISO 8601 text) or `bytes_hex` (hexadecimal text). A number written as text stays exact. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `quote_sql`

You ask: "Quote the names public.users and order, and the values O'Brien, 42 and null, for PostgreSQL."

Paramètres envoyés :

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

Réponse de l'outil :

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

## À savoir

- Writing values into the text by hand is the way that OWASP advises against: one missed value is an injection. Send values as parameters (`parameterize_sql` shows how) and use this tool for names, which cannot be parameters.
- Give the right `dialect`: each database quotes names and escapes text in its own way, and has its own longest name.
- The tool only writes text. It never runs the SQL and does not know your tables.
- Give `identifiers` or `values`, or `text` or `path` with `lines_as`, not several of them.

## Questions fréquentes

### Does quoting protect me against SQL injection?

Only partly. Quoting a name from a fixed list is fine. For a value that comes from a user, send it as a parameter, because one missed value is enough for an injection.

### Why are names quoted differently in each database?

PostgreSQL and SQLite use double quotes, MySQL uses backticks and SQL Server uses square brackets. The tool uses the style of the dialect that you choose.

### What happens to a number that is written as text?

With `auto`, it stays exact: the digits are not rounded. Use `value_type` `text` if you want it quoted as text.

## Outils proches

- [Replace values in SQL with placeholders](parameterize-sql-sql-parameterize-placeholders.md) : `parameterize_sql`
- [Turn CSV or JSON into SQL INSERT or IN lists](data-to-sql-csv-json-to-sql-insert.md) : `data_to_sql`
- [Check SQL for errors, risky and slow writing](check-sql-sql-checker-syntax-risky-queries.md) : `check_sql`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-128-outils)
