---
title: "Mettre entre guillemets les noms et valeurs SQL pour votre base"
description: "Met entre guillemets les noms de tables et de colonnes, et écrit les valeurs avec les bons échappements. Jusqu'à 1 000 éléments, jamais exécutés."
lang: fr
---

[English](../../tools/quote-sql-sql-quote-names-and-values.md)

# Mettre entre guillemets les noms et valeurs SQL pour votre base

`quote_sql` met entre guillemets les noms et les valeurs SQL comme votre base l'exige. Un nom comme `public.users` devient `"public"."users"` dans PostgreSQL et `` `public`.`users` `` dans MySQL. Un texte comme `O'Brien` devient `'O''Brien'`. Il traite jusqu'à 1 000 éléments à la fois et n'exécute jamais le SQL.

Outil `quote_sql` de [Toolset](../toolset.md), famille [SQL](../toolset.md#sql). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `quote_sql` ?

- Écrire un nom de table ou de colonne qui est un mot réservé, comme `order`, ou qui contient un espace ou une majuscule.
- Mettre une valeur avec un guillemet ou une barre oblique inverse dans un script écrit à la main.
- Mettre entre guillemets toute une colonne de noms ou de valeurs copiée depuis un fichier, une par ligne.

## Comment lancer `quote_sql` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset mets entre guillemets les noms public.users et order pour PostgreSQL
/toolset écris O'Brien, 42 et null comme valeurs SQL pour MySQL
/toolset mets entre guillemets chaque ligne de C:/Documents/colonnes.txt comme noms de colonnes pour SQL Server
```

Ou appelez cet outil directement par son nom :

```text
/toolset quote_sql postgresql
```

## Quels paramètres donner à `quote_sql` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `dialect` | `standard`, `postgresql`, `mysql`, `sqlite`, `transactsql` | Non | Le langage SQL : `standard` (lu comme PostgreSQL), `postgresql`, `mysql`, `sqlite` ou `transactsql` (SQL Server). Par défaut : `standard`. |
| `identifiers` | liste : texte | Non | De 1 à 1 000 noms de tables et de colonnes, comme `public.users`. |
| `values` | liste : texte, nombre ou autre valeur | Non | De 1 à 1 000 valeurs : texte, nombres, true ou false, null, et objets ou listes (écrits en texte JSON). |
| `text` | texte | Non | À la place de `identifiers` ou `values` : un nom ou une valeur par ligne. Demande `lines_as`. |
| `path` | texte | Non | Le chemin complet d'un fichier avec un nom ou une valeur par ligne, à la place de `text`. Demande `lines_as`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `lines_as` | `identifiers`, `values` | Non | Ce que sont les lignes de `text` ou de `path` : `identifiers` ou `values`. |
| `split_dots` | `true` ou `false` | Non | `true` pour mettre `schema.table` entre guillemets en deux noms. Par défaut : `true`. Indiquez `false` pour un nom qui contient un point. |
| `value_type` | `auto`, `text`, `number`, `boolean`, `timestamp`, `bytes_hex` | Non | Comment lire chaque valeur : `auto` (par défaut, selon son type), `text`, `number`, `boolean`, `timestamp` (texte ISO 8601) ou `bytes_hex` (texte hexadécimal). Un nombre écrit en texte reste exact. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `quote_sql`

Vous demandez : « Mets entre guillemets les noms public.users et order, et les valeurs O'Brien, 42 et null, pour PostgreSQL. »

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

Chaque nom est mis entre guillemets en deux parties, au point, et `order`, un mot réservé, est aussi mis entre guillemets. L'apostrophe dans O'Brien est doublée, le nombre reste nu et la valeur vide devient `NULL`.

## À savoir

- Écrire les valeurs à la main dans le texte est ce que l'OWASP déconseille : une seule valeur oubliée suffit pour une injection. Envoyez les valeurs comme paramètres (`parameterize_sql` montre comment) et utilisez cet outil pour les noms, qui ne peuvent pas être des paramètres.
- Indiquez le bon `dialect` : chaque base met les noms entre guillemets et échappe le texte à sa façon, et a sa propre longueur maximale de nom.
- L'outil ne fait qu'écrire du texte. Il n'exécute jamais le SQL et ne connaît pas vos tables.
- Indiquez `identifiers` ou `values`, ou `text` ou `path` avec `lines_as`, mais pas plusieurs à la fois.

## Questions fréquentes

### Les guillemets me protègent-ils de l'injection SQL ?

Seulement en partie. Mettre entre guillemets un nom pris dans une liste fixe ne pose pas de problème. Pour une valeur qui vient d'un utilisateur, envoyez-la comme paramètre, car une seule valeur oubliée suffit pour une injection.

### Pourquoi les noms sont-ils mis entre guillemets différemment selon la base ?

PostgreSQL et SQLite utilisent des guillemets doubles, MySQL des accents graves et SQL Server des crochets. L'outil suit le style du dialecte que vous choisissez.

### Que devient un nombre écrit en texte ?

Avec `auto`, il reste exact : les chiffres ne sont pas arrondis. Utilisez `value_type` `text` si vous souhaitez qu'il soit mis entre guillemets comme texte.

## Outils proches

- [Remplacer les valeurs d'une requête SQL par des paramètres](parameterize-sql-sql-remplacer-valeurs-parametres.md) : `parameterize_sql`
- [Transformer du CSV ou du JSON en INSERT ou en listes IN](data-to-sql-csv-json-vers-sql-insert.md) : `data_to_sql`
- [Vérifier du SQL : erreurs, écritures risquées et lentes](check-sql-verificateur-sql-erreurs-risques.md) : `check_sql`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Nouvel outil.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
