---
title: "Vérifier du SQL : erreurs, écritures risquées et lentes"
description: "Vérificateur SQL : erreurs de syntaxe, DELETE sans WHERE, = NULL, injection et écritures lentes, avec conseils et corrections. Il n'exécute jamais le SQL."
lang: fr
---

[English](../../tools/check-sql-sql-checker-syntax-risky-queries.md)

# Vérifier du SQL : erreurs, écritures risquées et lentes

`check_sql` lit du texte SQL et signale les erreurs de syntaxe ainsi que les écritures risquées ou lentes, comme un DELETE sans WHERE, `= NULL`, une valeur collée dans le texte ou un `LIKE` qui commence par `%`. Chaque constat a une règle, une gravité, un emplacement et un conseil. Il peut aussi donner le texte avec des corrections sûres. Il n'exécute jamais le SQL.

Outil `check_sql` de [Toolset](../toolset.md), famille [SQL](../toolset.md#sql). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `check_sql` ?

- Vérifier une requête avant qu'elle parte vers une base, surtout une requête qui modifie ou supprime des données.
- Relire un fichier de migration ou une requête produite par un programme, avec les mêmes règles à chaque fois.
- Repérer les endroits où une valeur est collée dans le texte au lieu d'être envoyée comme paramètre.

## Comment lancer `check_sql` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset vérifie ce SQL : SELECT * FROM orders WHERE total = NULL
/toolset vérifie C:/Documents/migration.sql pour SQL Server et n'affiche que les avertissements et les erreurs
/toolset corrige ce qui peut l'être sans risque dans C:/Documents/requete.sql
```

Ou appelez cet outil directement par son nom :

```text
/toolset check_sql "SELECT * FROM orders WHERE total = NULL" standard
```

## Quels paramètres donner à `check_sql` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | Non | Le SQL lui-même, s'il est court. Indiquez exactement un seul de `text`, `path`, `texts` et `paths`. |
| `path` | texte | Non | Le chemin complet du fichier qui contient le SQL, à la place de `text`. |
| `texts` | liste : texte | Non | À la place de `text` : de 1 à 100 textes SQL. Chacun a son propre rapport. |
| `paths` | liste : texte | Non | À la place de `path` : de 1 à 100 chemins complets de fichiers qui contiennent du SQL. Chaque fichier a son propre rapport. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier ou des fichiers, seulement avec `path` ou `paths`. Par défaut : `utf-8`. |
| `dialect` | `standard`, `postgresql`, `mysql`, `sqlite`, `transactsql` | Non | Le langage SQL : `standard` (lu comme PostgreSQL), `postgresql`, `mysql`, `sqlite` ou `transactsql` (SQL Server). Par défaut : `standard`. La syntaxe et certaines règles en dépendent. |
| `apply` | `none`, `safe`, `all` | Non | `none` : seulement un rapport (par défaut). `safe` : donne aussi le texte avec les corrections qui ne peuvent pas changer ce que renvoie une requête correcte. `all` : ajoute les corrections qui le peuvent, comme `= NULL` remplacé par `IS NULL`. La réponse indique les corrections appliquées. |
| `rules` | liste : texte | Non | Seulement ces règles, par identifiant, comme `write-without-where`. La liste figure dans « Bon à savoir ». Pas avec `skip`. |
| `skip` | liste : texte | Non | Les règles à laisser de côté, par identifiant. Pas avec `rules`. |
| `hints` | `true` ou `false` | Non | `true` pour ajouter deux règles souvent justes mais pas toujours : `literal-value` et `union-all-possible`. Par défaut : `false`. |
| `min_severity` | `advice`, `warning`, `error` | Non | Le constat le moins grave à donner : `advice`, `warning` ou `error`. Par défaut : `advice`, qui donne tout. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier. Avec un seul texte et `apply` à `safe` ou `all` : le SQL corrigé. Sinon : le rapport complet en JSON, avec tous les constats. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `check_sql`

Vous demandez : « Vérifie ce SQL : SELECT * FROM orders WHERE total = NULL »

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

La syntaxe est `ok`, et il y a deux constats. `select-star` est un conseil, à la ligne 1, colonne 8. `equals-null` est une erreur à la colonne 34 : `= NULL` n'est jamais vrai. Sa `fix` a le type `changes-result`, car écrire `IS NULL` change les lignes renvoyées. `corrected` vaut `false`, car `apply` n'a pas été demandé.

## À savoir

- L'outil ne fait que lire du texte. Il n'exécute jamais le SQL, ne voit ni votre base ni vos tables, et ne peut pas prouver qu'une requête est juste ou sûre. Une requête sans constat n'est pas prouvée sûre pour autant.
- Erreurs de syntaxe : `syntax-error` (le texte ne suit pas le dialecte, près de cet endroit) et `unterminated` (un guillemet, un commentaire ou une parenthèse qui n'est pas fermé).
- Lignes perdues ou modifiées : `write-without-where` (UPDATE ou DELETE sans WHERE), `destructive-statement` (DROP, TRUNCATE et similaires), `insert-without-columns` (INSERT qui ne nomme pas les colonnes).
- Résultats faux : `equals-null` (`= NULL` n'est jamais vrai), `null-in-list`, `not-in-subquery` (un seul NULL vide la réponse), `cartesian-join` (une jointure sans condition), `distinct-with-join`, `having-without-group-by`, `limit-without-order`, `derived-table-alias-missing` (une sous-requête dans FROM sans alias).
- Injection et sécurité : `injection-pattern` (comme `OR 1=1`), `concatenated-value` (une valeur collée dans le texte), `dynamic-sql` (du SQL construit comme texte), et avec `hints`, `literal-value`.
- Vitesse : `leading-wildcard-like` (`LIKE '%x'`), `function-on-column` (une fonction autour d'une colonne dans un filtre), `order-by-random`, `select-star`, `unqualified-column`, `nolock-hint`, et avec `hints`, `union-all-possible`.
- Noms et types : `reserved-word-name`, `varchar-without-length`, `float-for-money`, `table-without-primary-key`, `mixed-quoting`, `like-without-wildcard`, `order-by-position`, `implicit-join` et `dialect-feature` (une fonction que votre dialecte n'a pas).
- Une correction a un type. `same-result` ne peut pas changer ce que renvoie une requête correcte (une position dans ORDER BY remplacée par la colonne, un alias ajouté). `changes-result` le peut (`= NULL` devient `IS NULL`) : lisez le texte avant de l'exécuter.
- Gravité : `error` est presque toujours une erreur, `warning` est un risque à lire avec attention, `advice` est une habitude qui coûte plus tard.

## Questions fréquentes

### L'outil exécute-t-il ma requête pour la tester ?

Non. Il ne lit que le texte : rien n'est modifié et aucune donnée n'est lue. Pour savoir si une requête est juste, testez-la sur une copie de vos données.

### Pourquoi `= NULL` est-il compté comme une erreur ?

En SQL, une comparaison avec NULL n'est jamais vraie. `WHERE total = NULL` ne renvoie aucune ligne, même quand certains totaux sont vides. L'écriture juste est `IS NULL`.

### Un rapport sans constat veut-il dire que ma requête est sûre ?

Non. Les règles repèrent des motifs connus, pas tous les problèmes. Pour vous protéger contre l'injection, envoyez les valeurs comme paramètres depuis votre programme (`parameterize_sql` montre comment).

## Outils proches

- [Mettre en forme du SQL pour le lire, ou sur une seule ligne](format-sql-formateur-sql-mise-en-forme.md) : `format_sql`
- [Remplacer les valeurs d'une requête SQL par des paramètres](parameterize-sql-sql-remplacer-valeurs-parametres.md) : `parameterize_sql`
- [Mettre entre guillemets les noms et valeurs SQL pour votre base](quote-sql-sql-entre-guillemets-noms-valeurs.md) : `quote_sql`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Nouvel outil.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
