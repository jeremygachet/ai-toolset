---
title: "Transformer du CSV ou du JSON en INSERT ou en listes IN"
description: "Transforme des lignes CSV ou JSON en INSERT, ou une liste de valeurs en clause IN, pour quatre bases SQL. Le SQL n'est jamais exécuté."
lang: fr
---

[English](../../tools/data-to-sql-csv-json-to-sql-insert.md)

# Transformer du CSV ou du JSON en INSERT ou en listes IN

`data_to_sql` écrit du SQL à partir de données. Avec `insert`, il transforme les lignes d'un fichier CSV ou JSON en instructions INSERT, par lots de lignes et, si vous le demandez, avec un CREATE TABLE. Avec `in_list`, il transforme des valeurs séparées par des virgules, des tabulations ou des retours à la ligne en une clause `WHERE colonne IN (...)`. Il n'exécute jamais le SQL.

Outil `data_to_sql` de [Toolset](../toolset.md), famille [SQL](../toolset.md#sql). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `data_to_sql` ?

- Charger un export CSV dans une table, avec les instructions INSERT écrites pour vous.
- Transformer une colonne d'identifiants copiée depuis un tableur en liste IN.
- Préparer les mêmes données pour une autre base en changeant seulement le dialecte.

## Comment lancer `data_to_sql` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset transforme C:/Documents/ventes.csv en INSERT pour la table sales
/toolset écris WHERE id IN (...) pour 12, 15, 18
/toolset fais un CREATE TABLE et les INSERT pour C:/Documents/commandes.json dans SQLite
```

Ou appelez cet outil directement par son nom :

```text
/toolset data_to_sql insert C:/Documents/ventes.csv postgresql sales
```

## Quels paramètres donner à `data_to_sql` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | Non | Les lignes CSV ou JSON pour `insert`, ou les valeurs pour `in_list`, si elles sont courtes. Indiquez exactement un seul de `text`, `path`, `texts` et `paths`. |
| `path` | texte | Non | Le chemin complet du fichier qui contient les données, à la place de `text`. |
| `texts` | liste : texte | Non | Seulement avec `insert` : de 1 à 100 contenus, écrits dans une même table. À la place de `text`. |
| `paths` | liste : texte | Non | Seulement avec `insert` : de 1 à 100 chemins complets de fichiers, écrits dans une même table. À la place de `path`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier ou des fichiers, seulement avec `path` ou `paths`. Par défaut : `utf-8`. |
| `kind` | `insert`, `in_list` | Oui | `insert` : des instructions INSERT à partir des lignes d'un contenu CSV ou JSON. `in_list` : une liste IN (...) à partir de valeurs séparées par des virgules, des tabulations ou des retours à la ligne. |
| `dialect` | `standard`, `postgresql`, `mysql`, `sqlite`, `transactsql` | Non | Le langage SQL : `standard` (lu comme PostgreSQL), `postgresql`, `mysql`, `sqlite` ou `transactsql` (SQL Server). Par défaut : `standard`. |
| `table` | texte | Non | `insert` : la table, comme `public.users`. Par défaut : `records`. |
| `batch_size` | nombre entier | Non | `insert` : le nombre de lignes dans un INSERT, de 1 à 1 000. Par défaut : 100. SQL Server accepte au plus 1 000. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Non | `insert`, CSV : ce qui sépare les cellules : `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space` ou `auto`. Par défaut : `auto`. |
| `has_header` | `true` ou `false` | Non | `insert`, CSV : `true` si la première ligne contient les noms des colonnes. Par défaut : `true`. Avec `false`, les colonnes s'appellent `col_1`, `col_2`... |
| `columns` | liste : texte | Non | `insert` : seulement ces colonnes, dans cet ordre. |
| `rename` | objet | Non | `insert` : de nouveaux noms pour les colonnes, sous la forme `{"ancien":"nouveau"}`. |
| `types` | `auto`, `text` | Non | `insert`, CSV : `auto` (par défaut) lit les nombres, `true`, `false` et les cellules vides ; `text` garde chaque cellule comme texte. |
| `include_create_table` | `true` ou `false` | Non | `insert` : `true` pour écrire aussi un CREATE TABLE, avec des types devinés à partir des données. |
| `column` | texte | Non | `in_list` : la colonne, pour écrire `WHERE colonne IN (...)`. |
| `not_in` | `true` ou `false` | Non | `in_list` : `true` pour écrire NOT IN. |
| `value_type` | `auto`, `text`, `number` | Non | `in_list` : `auto` (par défaut) écrit les nombres nus quand toutes les valeurs sont des nombres, `text` met tout entre guillemets, `number` écrit tout nu. |
| `unique` | `true` ou `false` | Non | `in_list` : `true` pour supprimer les valeurs répétées. |
| `multiline` | `true` ou `false` | Non | `in_list` : `true` pour écrire une valeur par ligne. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `data_to_sql`

Vous demandez : « Transforme C:/Documents/ventes.csv en instructions INSERT pour la table sales dans PostgreSQL, et ne garde que le client et la ville. »

Paramètres envoyés :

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

Réponse de l'outil :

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

Les 5 lignes sont dans une seule instruction INSERT, avec les deux colonnes que vous avez choisies. Les noms sont mis entre guillemets à la manière de PostgreSQL et les accents sont conservés.

## À savoir

- L'outil ne fait qu'écrire du texte. Il n'exécute jamais le SQL, et les types devinés d'un CREATE TABLE sont un point de départ, pas une conception.
- Dans un CSV, les cellules vides et le mot `null` deviennent NULL, `true` et `false` deviennent des booléens, et les nombres entiers ou décimaux d'au plus 15 chiffres deviennent des nombres. Utilisez `types` `text` pour garder chaque cellule en texte. Un nombre comme `1200,50` avec une virgule décimale reste du texte.
- Un numéro de téléphone ou un code qui commence par un zéro doit rester du texte : utilisez `types` `text`, sinon il peut perdre son zéro.
- SQL Server accepte au plus 1 000 lignes dans un INSERT. Une liste de valeurs trop longue dans une clause IN peut aussi être refusée par certaines bases.
- Vérifiez les instructions INSERT sur une copie de la table avant de les exécuter sur de vraies données.

## Questions fréquentes

### L'outil charge-t-il les données dans ma base ?

Non. Il ne fait qu'écrire le texte SQL. Vous l'exécutez vous-même, après l'avoir relu, sur la base de votre choix.

### Peut-il écrire les instructions pour une autre base ?

Oui. Modifiez `dialect` : les noms sont mis entre guillemets et les valeurs écrites comme la base choisie l'exige.

### Comment écrire une liste IN à partir d'une colonne de tableur ?

Copiez la colonne, indiquez-la comme `text` avec `kind` `in_list` et le nom de la colonne. Les valeurs sont lues à partir des lignes, des tabulations ou des virgules.

## Outils proches

- [Mettre entre guillemets les noms et valeurs SQL pour votre base](quote-sql-sql-entre-guillemets-noms-valeurs.md) : `quote_sql`
- [Remplacer les valeurs d'une requête SQL par des paramètres](parameterize-sql-sql-remplacer-valeurs-parametres.md) : `parameterize_sql`
- [Convertir un CSV en JSON sans perdre les zéros des codes](csv-to-json-convertir-tableau-objets.md) : `csv_to_json`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Nouvel outil.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
