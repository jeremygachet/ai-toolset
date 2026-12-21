---
title: "Check SQL for errors, risky and slow writing"
description: "SQL checker: finds syntax errors, a DELETE without WHERE, = NULL, injection patterns and slow writing, with advice and safe fixes. It never runs the SQL."
lang: fr
---

[English](../../tools/check-sql-sql-checker-syntax-risky-queries.md)

# Check SQL for errors, risky and slow writing

`check_sql` reads SQL text and reports syntax errors and risky or slow writing, such as a DELETE without WHERE, `= NULL`, a value glued into the text, or a `LIKE` that starts with `%`. Each finding has a rule, a severity, a place and advice. It can also give the text with safe fixes. It never runs the SQL.

Outil `check_sql` de [Toolset](../toolset.md), famille [SQL](../toolset.md#sql). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `check_sql` ?

- Check a query before it goes to a database, most of all one that changes or deletes data.
- Review a migration file or a query built by a program, with the same rules every time.
- Find places where a value is joined into the text instead of being sent as a parameter.

## Comment lancer `check_sql` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset check this SQL: SELECT * FROM orders WHERE total = NULL
/toolset check C:/Documents/migration.sql for SQL Server and show only warnings and errors
/toolset fix what is safe to fix in C:/Documents/requete.sql
```

Ou appelle cet outil directement par son nom :

```text
/toolset check_sql "SELECT * FROM orders WHERE total = NULL" standard
```

## Quels paramètres donner à `check_sql` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | Non | The SQL itself, if it is short. Give exactly one of `text`, `path`, `texts` and `paths`. |
| `path` | texte | Non | The full path of the file that holds the SQL, instead of `text`. |
| `texts` | liste : texte | Non | Instead of `text`: from 1 to 100 SQL texts. Each one gets its own report. |
| `paths` | liste : texte | Non | Instead of `path`: from 1 to 100 full paths of files that hold SQL. Each file gets its own report. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | The encoding of the file or files, only with `path` or `paths`. Default: `utf-8`. |
| `dialect` | `standard`, `postgresql`, `mysql`, `sqlite`, `transactsql` | Non | The SQL language: `standard` (read like PostgreSQL), `postgresql`, `mysql`, `sqlite` or `transactsql` (SQL Server). Default: `standard`. The syntax and some rules depend on it. |
| `apply` | `none`, `safe`, `all` | Non | `none`: only report (default). `safe`: also give the text with the fixes that cannot change what a working query returns. `all`: also the fixes that can, such as `= NULL` becoming `IS NULL`. The answer says which fixes were applied. |
| `rules` | liste : texte | Non | Only these rules, by id, such as `write-without-where`. The list is under Good to know. Not with `skip`. |
| `skip` | liste : texte | Non | Leave these rules out, by id. Not with `rules`. |
| `hints` | `true` ou `false` | Non | `true` to also give two rules that are often right but not always: `literal-value` and `union-all-possible`. Default: `false`. |
| `min_severity` | `advice`, `warning`, `error` | Non | The least severe finding to give: `advice`, `warning` or `error`. Default: `advice`, which gives all. |
| `output_path` | texte | Non | The full path of a new file. With one text and `apply` `safe` or `all`: the corrected SQL. Otherwise: the whole report as JSON, with all the findings. An existing file is never replaced. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `check_sql`

You ask: "Check this SQL: SELECT * FROM orders WHERE total = NULL"

Paramètres envoyés :

```json
{
  "text": "SELECT * FROM orders WHERE total = NULL"
}
```

Réponse de l'outil :

```json
{
  "operation": "check_sql",
  "result": {
    "dialect": "standard",
    "statements": 1,
    "syntax": "ok",
    "counts": {
      "error": 1,
      "warning": 0,
      "advice": 1
    },
    "by_rule": {
      "select-star": 1,
      "equals-null": 1
    },
    "findings": [
      {
        "rule": "select-star",
        "severity": "advice",
        "line": 1,
        "column": 8,
        "message": "SELECT * reads every column, also the ones that are added later.",
        "advice": "List the columns that you need."
      },
      {
        "rule": "equals-null",
        "severity": "error",
        "line": 1,
        "column": 34,
        "message": "= NULL is never true: a comparison with NULL gives unknown.",
        "advice": "Write IS NULL.",
        "fix": {
          "kind": "changes-result",
          "line": 1,
          "column": 34,
          "length": 6,
          "with": "IS NULL"
        }
      }
    ],
    "corrected": false
  },
  "warnings": [
    "SQL tools only read and rewrite text. They do not run the SQL and do not see your database, so they cannot prove that a query is correct or safe. Read the result, send values as parameters from your program, and test on a copy of the data before you run it on real data."
  ]
}
```

The syntax is `ok`, and there are two findings. `select-star` is advice, at line 1, column 8. `equals-null` is an error at column 34: `= NULL` is never true. Its `fix` has the kind `changes-result`, because writing `IS NULL` changes the rows that come back. `corrected` is `false`, as `apply` was not asked for.

## À savoir

- The tool only reads text. It never runs the SQL, does not see your database or your tables and cannot prove that a query is right or safe. A query with no finding is not proved safe.
- Syntax errors: `syntax-error` (the text does not follow the dialect, near this place) and `unterminated` (a quote, a comment or a bracket that is not closed).
- Rows lost or changed: `write-without-where` (UPDATE or DELETE with no WHERE), `destructive-statement` (DROP, TRUNCATE and the like), `insert-without-columns` (INSERT that does not name the columns).
- Wrong results: `equals-null` (`= NULL` is never true), `null-in-list`, `not-in-subquery` (one NULL empties the answer), `cartesian-join` (a join with no condition), `distinct-with-join`, `having-without-group-by`, `limit-without-order`, `derived-table-alias-missing` (a sub-select in FROM with no alias).
- Injection and safety: `injection-pattern` (such as `OR 1=1`), `concatenated-value` (a value joined into the text), `dynamic-sql` (SQL built as text), and with `hints`, `literal-value`.
- Speed: `leading-wildcard-like` (`LIKE '%x'`), `function-on-column` (a function around a column in a filter), `order-by-random`, `select-star`, `unqualified-column`, `nolock-hint`, and with `hints`, `union-all-possible`.
- Names and types: `reserved-word-name`, `varchar-without-length`, `float-for-money`, `table-without-primary-key`, `mixed-quoting`, `like-without-wildcard`, `order-by-position`, `implicit-join` and `dialect-feature` (a feature that your dialect lacks).
- A fix has a kind. `same-result` cannot change what a working query returns (a position in ORDER BY replaced by the column, an alias added). `changes-result` can (`= NULL` to `IS NULL`): read the text before you run it.
- Severity: `error` is almost always a mistake, `warning` is a risk to read with care, `advice` is a habit that costs later.

## Questions fréquentes

### Does the tool run my query to test it?

No. It reads the text only, so nothing is changed and no data is read. To know if a query is right, test it on a copy of your data.

### Why does `= NULL` count as an error?

In SQL, a comparison with NULL is never true. `WHERE total = NULL` returns no row, even when some totals are empty. The right writing is `IS NULL`.

### Does a clean report mean my query is safe?

No. The rules find known patterns, not every problem. To protect against injection, send values as parameters from your program (`parameterize_sql` shows how).

## Outils proches

- [Format SQL for reading, or on one line](format-sql-sql-formatter-beautifier.md) : `format_sql`
- [Replace values in SQL with placeholders](parameterize-sql-sql-parameterize-placeholders.md) : `parameterize_sql`
- [Quote SQL names and values for your database](quote-sql-sql-quote-names-and-values.md) : `quote_sql`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-128-outils)
