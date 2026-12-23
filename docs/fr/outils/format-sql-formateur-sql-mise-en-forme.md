---
title: "Mettre en forme du SQL pour le lire, ou sur une seule ligne"
description: "Formateur SQL pour PostgreSQL, MySQL, SQLite et SQL Server. Met une requête en forme pour la lire, ou sur une ligne, sans l'exécuter."
lang: fr
---

[English](../../tools/format-sql-sql-formatter-beautifier.md)

# Mettre en forme du SQL pour le lire, ou sur une seule ligne

`format_sql` met du texte SQL en forme pour qu'il soit facile à lire : une clause par ligne, mots-clés en capitales, un retrait fixe. Il sait aussi mettre une requête sur une seule ligne compacte. Il connaît PostgreSQL, MySQL, SQLite et SQL Server. Il ne fait que réécrire le texte : le SQL n'est jamais exécuté.

Outil `format_sql` de [Toolset](../toolset.md), famille [SQL](../toolset.md#sql). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `format_sql` ?

- Rendre lisible une longue requête issue d'un journal ou d'un ORM, avant une relecture.
- Donner à chaque fichier d'un projet la même mise en forme, jusqu'à 100 fichiers en une demande.
- Mettre une requête sur une ligne pour la coller dans un fichier de configuration ou une commande shell.

## Comment lancer `format_sql` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset mets en forme ce SQL pour PostgreSQL : select id,name from users where age>30
/toolset mets en forme C:/Documents/rapport.sql avec 4 espaces et les mots-clés en minuscules
/toolset mets la requête de C:/Documents/requete.sql sur une seule ligne
```

Ou appelez cet outil directement par son nom :

```text
/toolset format_sql "select id,name from users u join orders o on o.user_id=u.id where o.total>100 order by name" postgresql
```

## Quels paramètres donner à `format_sql` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | Non | Le SQL lui-même, s'il est court. Indiquez exactement un seul de `text`, `path`, `texts` et `paths`. |
| `path` | texte | Non | Le chemin complet du fichier qui contient le SQL, à la place de `text`. |
| `texts` | liste : texte | Non | À la place de `text` : de 1 à 100 textes SQL. Chacun a sa propre réponse, dans le même ordre. |
| `paths` | liste : texte | Non | À la place de `path` : de 1 à 100 chemins complets de fichiers qui contiennent du SQL. Chaque fichier a sa propre réponse. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier ou des fichiers, seulement avec `path` ou `paths`. Par défaut : `utf-8`. |
| `dialect` | `standard`, `postgresql`, `mysql`, `sqlite`, `transactsql` | Non | Le langage SQL : `standard` (lu comme PostgreSQL), `postgresql`, `mysql`, `sqlite` ou `transactsql` (SQL Server). Par défaut : `standard`. |
| `keyword_case` | `upper`, `lower`, `preserve` | Non | La casse des mots-clés comme SELECT : `upper`, `lower` ou `preserve`. Les noms gardent toujours leur casse. Par défaut : `upper`. |
| `indent` | nombre entier | Non | Le nombre d'espaces de chaque niveau, de 1 à 8. Par défaut : 2. |
| `use_tabs` | `true` ou `false` | Non | `true` pour indenter avec des tabulations au lieu d'espaces. |
| `layout` | `expanded`, `compact` | Non | `expanded` : une clause par ligne (par défaut). `compact` : toute la requête sur une seule ligne, sans les commentaires, sauf les indices et les commentaires conditionnels MySQL, qui changent ce qui s'exécute. |
| `max_line` | nombre entier | Non | En mise en forme `expanded`, la largeur jusqu'à laquelle une parenthèse reste sur une ligne, de 20 à 200. Par défaut : 50. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `format_sql`

Vous demandez : « Mets en forme ce SQL pour PostgreSQL : select id,name from users u join orders o on o.user_id=u.id where o.total>100 order by name »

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

Le résultat est dans `untrusted_content` : chaque clause commence une ligne, les mots-clés sont en capitales et la jointure est indentée. `changed` vaut `true` car la mise en forme n'est pas celle de l'entrée. L'avertissement rappelle que les outils SQL n'exécutent jamais le SQL.

## À savoir

- L'outil ne fait que lire et réécrire le texte SQL. Il ne l'exécute jamais, ne voit pas votre base de données et ne peut pas prouver qu'une requête est juste ou sûre.
- Un texte qui n'est pas du SQL valide pour le dialecte choisi est refusé, avec l'endroit du problème : il n'est pas mis en forme au hasard.
- Indiquez le bon `dialect` pour les noms entre guillemets, `LIMIT` et `TOP`, et les autres écritures qui diffèrent d'une base à l'autre.
- La mise en forme compacte supprime les commentaires, qui peuvent contenir des notes utiles. Conservez le texte en mise en forme `expanded` si vous en avez besoin.

## Questions fréquentes

### L'outil modifie-t-il ce que fait ma requête ?

Non. Seuls les espaces, les retours à la ligne et la casse des mots-clés changent. Les noms, les valeurs et l'ordre des clauses restent les mêmes.

### Mon SQL est-il envoyé à un site web ?

Non. Le texte est mis en forme par un programme sur votre ordinateur. Il entre dans votre conversation avec Claude comme tout ce que vous y écrivez : ne collez donc pas un vrai mot de passe.

### Peut-il mettre en forme un fichier entier de nombreuses instructions ?

Oui. Indiquez le fichier dans `path` : chaque instruction est mise en forme, et la réponse donne leur nombre. Pour plusieurs fichiers, utilisez `paths`.

## Outils proches

- [Vérifier du SQL : erreurs, écritures risquées et lentes](check-sql-verificateur-sql-erreurs-risques.md) : `check_sql`
- [Remplacer les valeurs d'une requête SQL par des paramètres](parameterize-sql-sql-remplacer-valeurs-parametres.md) : `parameterize_sql`
- [Mettre entre guillemets les noms et valeurs SQL pour votre base](quote-sql-sql-entre-guillemets-noms-valeurs.md) : `quote_sql`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Nouvel outil.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
