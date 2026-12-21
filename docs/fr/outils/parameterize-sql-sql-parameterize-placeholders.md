---
title: "Replace values in SQL with placeholders"
description: "Turns the values written in a SQL query into placeholders such as $1, ? or @p1 and lists them, for PostgreSQL, MySQL, SQLite and SQL Server. Never runs the SQL."
lang: fr
---

[English](../../tools/parameterize-sql-sql-parameterize-placeholders.md)

# Replace values in SQL with placeholders

`parameterize_sql` replaces the values written in a SQL query, such as `'a@b.com'` or `30`, with placeholders in the style of your database: `$1` for PostgreSQL, `?` for MySQL and SQLite, `@p1` for SQL Server. It gives the new text and the list of values, so that your program can send them as parameters.

Outil `parameterize_sql` de [Toolset](../toolset.md), famille [SQL](../toolset.md#sql). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `parameterize_sql` ?

- Turn a query with values written in it into one that your code can run safely, with parameters.
- Remove an injection risk found by `check_sql`, where a value is joined into the text.
- See which values a long query holds, in order.

## Comment lancer `parameterize_sql` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset parameterize: SELECT * FROM users WHERE email = 'a@b.com'
/toolset replace the values in C:/Documents/requete.sql with named placeholders
/toolset use question marks for the values in this MySQL query
```

Ou appelle cet outil directement par son nom :

```text
/toolset parameterize_sql "SELECT * FROM users WHERE email = 'a@b.com' AND age > 30 LIMIT 10" postgresql
```

## Quels paramètres donner à `parameterize_sql` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | Non | The SQL itself, if it is short. Give exactly one of `text`, `path`, `texts` and `paths`. |
| `path` | texte | Non | The full path of the file that holds the SQL, instead of `text`. |
| `texts` | liste : texte | Non | Instead of `text`: from 1 to 100 SQL texts. Each one gets its own answer. |
| `paths` | liste : texte | Non | Instead of `path`: from 1 to 100 full paths of files that hold SQL. Each file gets its own answer. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | The encoding of the file or files, only with `path` or `paths`. Default: `utf-8`. |
| `dialect` | `standard`, `postgresql`, `mysql`, `sqlite`, `transactsql` | Non | The SQL language: `standard` (read like PostgreSQL), `postgresql`, `mysql`, `sqlite` or `transactsql` (SQL Server). Default: `standard`. |
| `style` | `auto`, `question`, `numbered`, `named`, `at` | Non | The look of the placeholders: `auto` (default: `$1` for PostgreSQL, `?` for MySQL, SQLite and standard, `@p1` for SQL Server), `question` (`?`), `numbered` (`$1`, or `?1` in SQLite), `named` (`:p1`) or `at` (`@p1`). |
| `keep_numbers_in` | liste : `limit`, `order_by`, `types` | Non | The numbers that stay in the text, because they shape the query: `limit` (after LIMIT, OFFSET, TOP and FETCH), `order_by` (positions in ORDER BY and GROUP BY) and `types` (sizes such as VARCHAR(10)). Default: all three. Give `[]` to move every number. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `parameterize_sql`

You ask: "Parameterize this SQL for PostgreSQL: SELECT * FROM users WHERE email = 'a@b.com' AND age > 30 LIMIT 10"

Paramètres envoyés :

```json
{
  "text": "SELECT * FROM users WHERE email = 'a@b.com' AND age > 30 LIMIT 10",
  "dialect": "postgresql"
}
```

Réponse de l'outil :

```json
{
  "operation": "parameterize_sql",
  "result": {
    "dialect": "postgresql",
    "style": "numbered",
    "count": 2
  },
  "warnings": [
    "SQL tools only read and rewrite text. They do not run the SQL and do not see your database, so they cannot prove that a query is correct or safe. Read the result, send values as parameters from your program, and test on a copy of the data before you run it on real data.",
    "A placeholder replaces one value. It cannot replace a table or column name, a sort direction (ASC or DESC) or a whole IN list: write one placeholder for each item, and choose names and directions from a fixed list in your program."
  ],
  "untrusted_content": {
    "sql": "SELECT * FROM users WHERE email = $1 AND age > $2 LIMIT 10",
    "values": [
      "a@b.com",
      30
    ],
    "kept_in_text": [
      "10"
    ]
  }
}
```

The two values became `$1` and `$2`, and `values` lists them in order: the text `a@b.com` and the number 30. The `10` after LIMIT stays in the text and is listed in `kept_in_text`. The second warning reminds you that a placeholder cannot replace a name or a whole list.

## À savoir

- A placeholder replaces one value. It cannot replace a table or column name, a sort direction (ASC or DESC) or a whole IN list: write one placeholder for each item of a list, and choose names and directions from a fixed list in your program.
- The numbers that shape the query stay in the text and are listed in `kept_in_text`. Change `keep_numbers_in` if your database lets you send them as parameters.
- The tool only rewrites text. It does not run the SQL and cannot prove that the new query is right: test it on a copy of your data.
- Check that the placeholder style is the one of your database driver. Some drivers use other marks.

## Questions fréquentes

### Why use parameters rather than values in the text?

With a parameter, the database never reads the value as SQL, so a value such as `x'; DROP TABLE users; --` is only data. This is the usual defence against SQL injection.

### Can a placeholder replace a column name?

No. Names, sort directions and keywords cannot be parameters. If they come from a user, choose them from a fixed list in your program.

### Is the order of the values important?

Yes. In `values`, the first item is for the first placeholder, and so on. With `$1`-style placeholders, the number says the place.

## Outils proches

- [Check SQL for errors, risky and slow writing](check-sql-sql-checker-syntax-risky-queries.md) : `check_sql`
- [Quote SQL names and values for your database](quote-sql-sql-quote-names-and-values.md) : `quote_sql`
- [Turn CSV or JSON into SQL INSERT or IN lists](data-to-sql-csv-json-to-sql-insert.md) : `data_to_sql`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-128-outils)
