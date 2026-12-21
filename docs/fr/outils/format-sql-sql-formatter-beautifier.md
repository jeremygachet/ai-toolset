---
title: "Format SQL for reading, or on one line"
description: "SQL formatter and beautifier for PostgreSQL, MySQL, SQLite and SQL Server. Lays out a query for reading or on one line, with no database and without running it."
lang: fr
---

[English](../../tools/format-sql-sql-formatter-beautifier.md)

# Format SQL for reading, or on one line

`format_sql` lays out SQL text so that it is easy to read: one clause on each line, keywords in capitals, a fixed indent. It can also put a query on one compact line. It knows PostgreSQL, MySQL, SQLite and SQL Server. It only rewrites text: the SQL is never run.

Outil `format_sql` de [Toolset](../toolset.md), famille [SQL](../toolset.md#sql). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `format_sql` ?

- Make a long query from a log or an ORM readable before a review.
- Give every file of a project the same layout, up to 100 files in one request.
- Put a query on one line to paste it in a configuration file or a shell command.

## Comment lancer `format_sql` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset format this SQL for PostgreSQL: select id,name from users where age>30
/toolset format C:/Documents/rapport.sql with 4 spaces and lower case keywords
/toolset put the query in C:/Documents/requete.sql on one line
```

Ou appelle cet outil directement par son nom :

```text
/toolset format_sql "select id,name from users u join orders o on o.user_id=u.id where o.total>100 order by name" postgresql
```

## Quels paramètres donner à `format_sql` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | Non | The SQL itself, if it is short. Give exactly one of `text`, `path`, `texts` and `paths`. |
| `path` | texte | Non | The full path of the file that holds the SQL, instead of `text`. |
| `texts` | liste : texte | Non | Instead of `text`: from 1 to 100 SQL texts. Each one gets its own answer, in the same order. |
| `paths` | liste : texte | Non | Instead of `path`: from 1 to 100 full paths of files that hold SQL. Each file gets its own answer. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | The encoding of the file or files, only with `path` or `paths`. Default: `utf-8`. |
| `dialect` | `standard`, `postgresql`, `mysql`, `sqlite`, `transactsql` | Non | The SQL language: `standard` (read like PostgreSQL), `postgresql`, `mysql`, `sqlite` or `transactsql` (SQL Server). Default: `standard`. |
| `keyword_case` | `upper`, `lower`, `preserve` | Non | The case of keywords such as SELECT: `upper`, `lower` or `preserve`. Names always keep their case. Default: `upper`. |
| `indent` | nombre entier | Non | The number of spaces for each level, from 1 to 8. Default: 2. |
| `use_tabs` | `true` ou `false` | Non | `true` to indent with tabs instead of spaces. |
| `layout` | `expanded`, `compact` | Non | `expanded`: one clause on each line (default). `compact`: the whole query on one line, with the comments removed, except hints and MySQL conditional comments, which change what runs. |
| `max_line` | nombre entier | Non | In the expanded layout, the width up to which a bracket stays on one line, from 20 to 200. Default: 50. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `format_sql`

You ask: "Format this SQL for PostgreSQL: select id,name from users u join orders o on o.user_id=u.id where o.total>100 order by name"

Paramètres envoyés :

```json
{
  "text": "select id,name from users u join orders o on o.user_id=u.id where o.total>100 order by name",
  "dialect": "postgresql"
}
```

Réponse de l'outil :

```json
{
  "operation": "format_sql",
  "result": {
    "dialect": "postgresql",
    "layout": "expanded",
    "statements": 1,
    "changed": true
  },
  "warnings": [
    "SQL tools only read and rewrite text. They do not run the SQL and do not see your database, so they cannot prove that a query is correct or safe. Read the result, send values as parameters from your program, and test on a copy of the data before you run it on real data."
  ],
  "untrusted_content": "SELECT\n  id,\n  name\nFROM\n  users u\n  JOIN orders o ON o.user_id = u.id\nWHERE\n  o.total > 100\nORDER BY\n  name"
}
```

The result is in `untrusted_content`: each clause starts a line, the keywords are in capitals and the join is indented. `changed` is `true` because the layout is not the one of the input. The warning reminds you that SQL tools never run the SQL.

## À savoir

- The tool only reads and rewrites SQL text. It never runs it, does not see your database and cannot prove that a query is right or safe.
- A text that is not valid SQL for the chosen dialect is refused with the place of the problem, not laid out by guess.
- Give the right `dialect` for quoted names, `LIMIT` and `TOP`, and other writing that differs between databases.
- The compact layout removes comments, which can hold useful notes. Keep the expanded text if you need them.

## Questions fréquentes

### Does the tool change what my query does?

No. Only spaces, line breaks and the case of keywords change. Names, values and the order of the clauses stay as they are.

### Is my SQL sent to a website?

No. The text is laid out by a program on your computer. It enters your conversation with Claude like anything you write there, so do not paste a real password.

### Can it format a whole file of many statements?

Yes. Give the file in `path`: every statement is laid out, and the answer gives their number. For many files, use `paths`.

## Outils proches

- [Check SQL for errors, risky and slow writing](check-sql-sql-checker-syntax-risky-queries.md) : `check_sql`
- [Replace values in SQL with placeholders](parameterize-sql-sql-parameterize-placeholders.md) : `parameterize_sql`
- [Quote SQL names and values for your database](quote-sql-sql-quote-names-and-values.md) : `quote_sql`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-128-outils)
