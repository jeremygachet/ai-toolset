---
title: "Remplacer les valeurs d'une requête SQL par des paramètres"
description: "Remplace les valeurs d'une requête SQL par des paramètres ($1, ?, @p1) et les liste, pour quatre bases SQL. N'exécute jamais le SQL."
lang: fr
---

[English](../../tools/parameterize-sql-sql-parameterize-placeholders.md)

# Remplacer les valeurs d'une requête SQL par des paramètres

`parameterize_sql` remplace les valeurs écrites dans une requête SQL, comme `'a@b.com'` ou `30`, par des paramètres dans le style de votre base : `$1` pour PostgreSQL, `?` pour MySQL et SQLite, `@p1` pour SQL Server. Il donne le nouveau texte et la liste des valeurs, pour que votre programme puisse les envoyer comme paramètres.

Outil `parameterize_sql` de [Toolset](../toolset.md), famille [SQL](../toolset.md#sql). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `parameterize_sql` ?

- Transformer une requête où des valeurs sont écrites en dur en une requête que votre code peut exécuter en toute sécurité, avec des paramètres.
- Supprimer un risque d'injection repéré par `check_sql`, où une valeur est collée dans le texte.
- Voir quelles valeurs contient une longue requête, dans l'ordre.

## Comment lancer `parameterize_sql` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset paramètre : SELECT * FROM users WHERE email = 'a@b.com'
/toolset remplace les valeurs de C:/Documents/requete.sql par des paramètres nommés
/toolset utilise des points d'interrogation pour les valeurs de cette requête MySQL
```

Ou appelez cet outil directement par son nom :

```text
/toolset parameterize_sql "SELECT * FROM users WHERE email = 'a@b.com' AND age > 30 LIMIT 10" postgresql
```

## Quels paramètres donner à `parameterize_sql` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | Non | Le SQL lui-même, s'il est court. Indiquez exactement un seul de `text`, `path`, `texts` et `paths`. |
| `path` | texte | Non | Le chemin complet du fichier qui contient le SQL, à la place de `text`. |
| `texts` | liste : texte | Non | À la place de `text` : de 1 à 100 textes SQL. Chacun a sa propre réponse. |
| `paths` | liste : texte | Non | À la place de `path` : de 1 à 100 chemins complets de fichiers qui contiennent du SQL. Chaque fichier a sa propre réponse. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier ou des fichiers, seulement avec `path` ou `paths`. Par défaut : `utf-8`. |
| `dialect` | `standard`, `postgresql`, `mysql`, `sqlite`, `transactsql` | Non | Le langage SQL : `standard` (lu comme PostgreSQL), `postgresql`, `mysql`, `sqlite` ou `transactsql` (SQL Server). Par défaut : `standard`. |
| `style` | `auto`, `question`, `numbered`, `named`, `at` | Non | L'aspect des paramètres : `auto` (par défaut : `$1` pour PostgreSQL, `?` pour MySQL, SQLite et standard, `@p1` pour SQL Server), `question` (`?`), `numbered` (`$1`, ou `?1` dans SQLite), `named` (`:p1`) ou `at` (`@p1`). |
| `keep_numbers_in` | liste : `limit`, `order_by`, `types` | Non | Les nombres qui restent dans le texte, parce qu'ils façonnent la requête : `limit` (après LIMIT, OFFSET, TOP et FETCH), `order_by` (positions dans ORDER BY et GROUP BY) et `types` (tailles comme VARCHAR(10)). Par défaut : les trois. Indiquez `[]` pour transformer tous les nombres. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `parameterize_sql`

Vous demandez : « Paramètre ce SQL pour PostgreSQL : SELECT * FROM users WHERE email = 'a@b.com' AND age > 30 LIMIT 10 »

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

Les deux valeurs sont devenues `$1` et `$2`, et `values` les liste dans l'ordre : le texte `a@b.com` et le nombre 30. Le `10` après LIMIT reste dans le texte et figure dans `kept_in_text`. Le second avertissement rappelle qu'un paramètre ne peut pas remplacer un nom ni une liste entière.

## À savoir

- Un paramètre remplace une seule valeur. Il ne peut pas remplacer un nom de table ou de colonne, un sens de tri (ASC ou DESC) ni une liste IN entière : utilisez un paramètre pour chaque élément d'une liste, et choisissez les noms et les sens dans une liste fixe de votre programme.
- Les nombres qui façonnent la requête restent dans le texte et sont listés dans `kept_in_text`. Modifiez `keep_numbers_in` si votre base permet de les envoyer comme paramètres.
- L'outil ne fait que réécrire le texte. Il n'exécute pas le SQL et ne peut pas prouver que la nouvelle requête est juste : testez-la sur une copie de vos données.
- Vérifiez que le style des paramètres est celui de votre pilote de base de données. Certains pilotes utilisent d'autres marques.

## Questions fréquentes

### Pourquoi utiliser des paramètres plutôt que les valeurs dans le texte ?

Avec un paramètre, la base de données ne lit jamais la valeur comme du SQL : une valeur comme `x'; DROP TABLE users; --` n'est alors qu'une donnée. C'est la défense habituelle contre l'injection SQL.

### Un paramètre peut-il remplacer un nom de colonne ?

Non. Les noms, les sens de tri et les mots-clés ne peuvent pas être des paramètres. S'ils viennent d'un utilisateur, choisissez-les dans une liste fixe de votre programme.

### L'ordre des valeurs compte-t-il ?

Oui. Dans `values`, le premier élément va au premier paramètre, et ainsi de suite. Avec des paramètres de type `$1`, le numéro indique la place.

## Outils proches

- [Vérifier du SQL : erreurs, écritures risquées et lentes](check-sql-verificateur-sql-erreurs-risques.md) : `check_sql`
- [Mettre entre guillemets les noms et valeurs SQL pour votre base](quote-sql-sql-entre-guillemets-noms-valeurs.md) : `quote_sql`
- [Transformer du CSV ou du JSON en INSERT ou en listes IN](data-to-sql-csv-json-vers-sql-insert.md) : `data_to_sql`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Nouvel outil.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
