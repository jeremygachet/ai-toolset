---
title: "Trier et filtrer un fichier CSV par colonne"
description: "Gardez les lignes d'un CSV qui répondent à une condition (contient, égal, supérieur à) et triez-les par texte, nombre ou date, avec les décimales à virgule."
lang: fr
---

[English](../../tools/sort-filter-order-rows-by-condition-csv.md)

# Trier et filtrer un fichier CSV par colonne

`sort_filter` garde les lignes d'un fichier CSV qui remplissent une condition, les trie selon une colonne, ou fait les deux à la fois. Les conditions portent sur du texte, des nombres ou des cellules vides. Par exemple, il extrait les ventes d'au moins 450 € et les classe du plus grand montant au plus petit.

Outil `sort_filter` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `sort_filter` ?

- Extraire les ventes supérieures à un montant ou les clients d'une ville.
- Classer des factures de la plus élevée à la plus basse.
- Lister les fiches dont une information obligatoire est vide.

## Comment lancer `sort_filter` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset garde les ventes de plus de 450 € dans C:/Documents/ventes.csv
/toolset trie C:/Documents/ventes.csv par Date, de la plus ancienne à la plus récente
/toolset montre les lignes de C:/Documents/ventes.csv où Ville contient Lyon
```

Ou appelez cet outil directement par son nom :

```text
/toolset sort_filter C:/Documents/ventes.csv semicolon Ville equals Lyon
```

## Quels paramètres donner à `sort_filter` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Le séparateur des cellules. La première ligne du fichier est toujours lue comme celle des titres. |
| `filter_column` | texte | Non | La colonne testée par le filtre, avec son nom exact, accents et majuscules compris. |
| `filter_operator` | `contains`, `not_contains`, `equals`, `not_equals`, `starts_with`, `ends_with`, `regex`, `gt`, `gte`, `lt`, `lte`, `is_empty`, `not_empty` | Non | La condition. Texte : contient, ne contient pas, égal, différent, commence par, finit par, expression régulière (`regex`). Nombres : `gt` (supérieur à), `gte` (supérieur ou égal), `lt` (inférieur à), `lte` (inférieur ou égal). Vides : `is_empty`, `not_empty`. |
| `filter_value` | texte | Non | La valeur cherchée, écrite comme dans le fichier. Inutile avec `is_empty` et `not_empty`. |
| `case_sensitive` | `true` ou `false` | Non | `true` pour distinguer majuscules et minuscules dans un filtre de texte. Par défaut : `false`. |
| `sort_column` | texte | Non | La colonne du tri. Un tri demande aussi `sort_direction` et `sort_type`. |
| `sort_direction` | `asc`, `desc` | Non | `asc` pour l'ordre croissant, `desc` pour l'ordre décroissant. |
| `sort_type` | `text`, `number`, `date` | Non | La façon de comparer : `text` (texte), `number` (nombre) ou `date` (seulement AAAA-MM-JJ, avec ou sans heure). |
| `decimal_separator` | `point`, `comma` | Non | L'écriture des décimales : `comma` ou `point`. Obligatoire pour comparer ou trier des nombres. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `sort_filter`

Vous demandez : « Garde les ventes d'au moins 450 € de C:/Documents/ventes.csv, de la plus élevée à la plus basse. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/ventes.csv",
  "delimiter": "semicolon",
  "filter_column": "Montant",
  "filter_operator": "gte",
  "filter_value": "450",
  "sort_column": "Montant",
  "sort_direction": "desc",
  "sort_type": "number",
  "decimal_separator": "comma"
}
```

Réponse de l'outil :

```json
{
  "operation": "sort_filter",
  "result": {
    "rows_in": 5,
    "rows_out": 4,
    "cells_that_are_not_numbers": 0
  },
  "assumptions": [
    "The first record was read as the column names.",
    "Empty cells never match a number filter.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Client;Ville;Montant;Date\nPetit;Paris;2300,10;2026-12-15\nDurand;Lyon;1200,50;2026-12-03\nDurand;Lyon;1200,50;2026-12-03\nMartin;Nîmes;450,25;2026-12-01"
}
```

4 ventes sur 5 atteignent 450 €. Celle de Petit arrive en tête avec 2 300,10 €, et celle de Lefèvre à 80 € est écartée.

## À savoir

- Les dates JJ/MM/AAAA ne se trient pas directement. Séparez-les avec `split_column`, réunissez année, mois et jour avec `merge_columns`, puis triez la nouvelle colonne.
- `1 200,50` avec un espace et `1200 €` ne sont pas lus comme des nombres. Un tri s'arrête sur la cellule ; un filtre l'écarte et donne le nombre de cellules concernées.
- Un seul filtre et un seul tri par appel. Pour deux conditions, Claude relance l'outil sur le premier résultat.
- Dans un filtre de texte, les accents comptent : « Nimes » ne trouve pas « Nîmes ».

## Questions fréquentes

### Pourquoi un tri de dates au format JJ/MM/AAAA donne-t-il un mauvais ordre ?

Parce qu'un tri de texte compare d'abord le jour : 03/02/2026 passe avant 15/01/2026. Le format AAAA-MM-JJ évite ce problème, car l'année et le mois viennent en premier.

### Comment trier des nombres à virgule correctement ?

Demandez un tri numérique en précisant que les décimales s'écrivent avec une virgule. Un tri de texte ne respecte pas l'ordre des nombres décimaux ni des nombres négatifs.

### Peut-on filtrer un CSV sans tenir compte des majuscules ?

Oui, c'est le réglage par défaut : « lyon » trouve « Lyon ». Pour une recherche stricte, demandez de respecter la casse.

## Outils proches

- [Séparer une colonne CSV en plusieurs : nom, date, référence](split-column-separer-colonne-csv.md) : `split_column`
- [Supprimer les doublons d'un fichier CSV](handle-duplicates-supprimer-doublons-csv.md) : `handle_duplicates`
- [Extraire des données d'un JSON avec JSONPath](query-path-extraire-donnees-jsonpath.md) : `query_path`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
