---
title: "Supprimer les doublons d'un fichier CSV"
description: "Supprimez, isolez ou marquez les lignes en double d'un CSV, sur toutes les colonnes ou sur celles que vous choisissez, comme l'adresse e-mail d'un contact."
lang: fr
---

[English](../../tools/handle-duplicates-remove-repeated-rows-csv.md)

# Supprimer les doublons d'un fichier CSV

`handle_duplicates` trouve les lignes en double d'un fichier CSV, puis les supprime, les affiche à part ou les marque. La comparaison porte sur toutes les colonnes ou seulement sur certaines, comme l'e-mail. Par exemple, dans un fichier de 5 ventes où celle de Durand apparaît deux fois, il garde 4 lignes.

Outil `handle_duplicates` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `handle_duplicates` ?

- Dédoublonner une liste de contacts sur l'adresse e-mail avant un envoi.
- Repérer une facture ou une vente saisie deux fois, sans rien supprimer.
- Garder la dernière version de chaque client quand les mises à jour sont ajoutées à la fin du fichier.

## Comment lancer `handle_duplicates` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset supprime les lignes en double de C:/Documents/ventes.csv
/toolset montre seulement les doublons de C:/Documents/ventes.csv
/toolset garde la dernière ligne de chaque Client dans C:/Documents/ventes.csv
```

Ou appelez cet outil directement par son nom :

```text
/toolset handle_duplicates C:/Documents/ventes.csv semicolon true remove
```

## Quels paramètres donner à `handle_duplicates` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Le séparateur des cellules, conservé dans le résultat. `auto` le cherche dans le fichier. |
| `has_header` | `true` ou `false` | Oui | `true` si la première ligne contient les titres. Avec `false`, désignez les colonnes par `col_1`, `col_2`, etc. |
| `mode` | `remove`, `only_duplicates`, `mark` | Oui | `remove` garde une ligne par groupe, `only_duplicates` renvoie toutes les lignes qui ont une copie, `mark` garde tout et ajoute deux colonnes. |
| `columns` | liste : texte | Non | Les colonnes à comparer, avec leur nom exact. Par défaut : toutes les colonnes. |
| `keep` | `first`, `last` | Non | La ligne gardée dans chaque groupe : `first` (la première) ou `last` (la dernière). Seulement avec `remove`. Par défaut : `first`. |
| `case_sensitive` | `true` ou `false` | Non | `false` pour que « Durand » et « DURAND » soient égaux. Par défaut : `true`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `handle_duplicates`

Vous demandez : « Supprime les lignes en double de C:/Documents/ventes.csv. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/ventes.csv",
  "delimiter": "semicolon",
  "has_header": true,
  "mode": "remove"
}
```

Réponse de l'outil :

```json
{
  "operation": "handle_duplicates",
  "result": {
    "rows_in": 5,
    "rows_out": 4,
    "rows_removed": 1,
    "groups_of_duplicates": 1,
    "rows_that_have_a_copy": 2,
    "extra_copies": 1
  },
  "assumptions": [
    "Rows are duplicates when all columns are the same. Capitals count; accents and spaces count.",
    "The first row of each group is kept.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Client;Ville;Montant;Date\nDurand;Lyon;1200,50;2026-12-03\nLefèvre;Orléans;80,00;2026-12-10\nMartin;Nîmes;450,25;2026-12-01\nPetit;Paris;2300,10;2026-12-15"
}
```

La vente de Durand du 3 décembre était présente deux fois. L'outil garde la première et renvoie 4 lignes sur 5.

## À savoir

- La comparaison est exacte : « Lefèvre » et « Lefevre » ne sont pas des doublons, ni deux noms qui diffèrent d'un espace. Retirez d'abord les espaces en trop avec `clean_cells`.
- Si vous comparez une seule colonne, les autres données des lignes supprimées sont perdues dans le résultat, même si elles étaient différentes.
- Le fichier d'origine n'est pas modifié. Pour garder le résultat, donnez le chemin d'un nouveau fichier, à importer en UTF-8 dans Excel.

## Questions fréquentes

### Comment supprimer les doublons d'après une seule colonne ?

Indiquez cette colonne dans votre demande, par exemple « supprime les doublons d'après la colonne E-mail ». L'outil garde une ligne entière pour chaque valeur de cette colonne.

### Comment voir les doublons sans rien effacer ?

Demandez de les marquer. Le mode `mark` ajoute la colonne `_is_duplicate`, qui vaut `false` pour la première ligne d'un groupe et `true` pour les suivantes, et la colonne `_occurrences`, qui donne le nombre de répétitions.

## Outils proches

- [Nettoyer un fichier CSV : espaces en trop, lignes vides, N/A](clean-cells-nettoyer-espaces-lignes-vides.md) : `clean_cells`
- [Trier et filtrer un fichier CSV par colonne](sort-filter-trier-filtrer-lignes-csv.md) : `sort_filter`
- [Trouver les fichiers en double dans un dossier](find-duplicate-files-trouver-fichiers-en-double.md) : `find_duplicate_files`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
