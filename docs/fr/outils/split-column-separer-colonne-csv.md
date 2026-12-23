---
title: "Séparer une colonne CSV en plusieurs : nom, date, référence"
description: "Découpez une colonne d'un CSV en 2 à 12 colonnes selon un espace, une barre, un tiret ou une expression régulière, et nommez chaque partie."
lang: fr
---

[English](../../tools/split-column-divide-cell-into-parts-csv.md)

# Séparer une colonne CSV en plusieurs : nom, date, référence

`split_column` découpe une colonne d'un fichier CSV en plusieurs nouvelles colonnes, à chaque endroit où se trouve un texte donné : espace, barre oblique, tiret ou expression régulière. Par exemple, la date 03/02/2026 coupée à chaque « / » donne trois colonnes : Jour 03, Mois 02 et Année 2026.

Outil `split_column` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `split_column` ?

- Préparer un tri chronologique en séparant le jour, le mois et l'année de dates françaises.
- Séparer un prénom et un nom écrits dans la même cellule.
- Extraire les parties d'une référence comme FR-2026-0042.

## Comment lancer `split_column` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset sépare Date en Jour, Mois, Année dans C:/Documents/factures-dates-francaises.csv
/toolset coupe la colonne Facture de C:/Documents/factures-dates-francaises.csv au tiret, en Type et Numéro
```

Ou appelez cet outil directement par son nom :

```text
/toolset split_column C:/Documents/factures-dates-francaises.csv semicolon Date / Jour,Mois,Année
```

## Quels paramètres donner à `split_column` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Le séparateur des cellules du fichier, à ne pas confondre avec `split_by`. La première ligne est toujours lue comme celle des titres. |
| `column` | texte | Oui | Le nom exact de la colonne à découper. |
| `split_by` | texte | Oui | Le texte qui sépare les parties dans la cellule, par exemple un espace ou `/`. Avec `use_regex`, c'est une expression régulière. |
| `use_regex` | `true` ou `false` | Non | `true` pour lire `split_by` comme une expression régulière, par exemple `[,/]` pour couper à une virgule ou à une barre. Par défaut : `false`. |
| `new_columns` | liste : texte | Non | Les noms des nouvelles colonnes, de 2 à 12. Par défaut : l'ancien nom suivi de `_1`, `_2`, etc. |
| `max_parts` | nombre entier | Non | Le nombre maximal de parties, de 2 à 12. Par défaut : le nombre de `new_columns`, ou 2 sans noms. S'il est donné avec `new_columns`, les deux doivent être égaux. |
| `drop_original` | `true` ou `false` | Non | `true` pour retirer la colonne d'origine. Par défaut : `false`. |
| `trim_parts` | `true` ou `false` | Non | Retire les espaces autour de chaque partie. Par défaut : `true`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `split_column`

Vous demandez : « Sépare la colonne Date de C:/Documents/factures-dates-francaises.csv en Jour, Mois et Année, sans garder l'ancienne colonne. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/factures-dates-francaises.csv",
  "delimiter": "semicolon",
  "column": "Date",
  "split_by": "/",
  "new_columns": [
    "Jour",
    "Mois",
    "Année"
  ],
  "drop_original": true
}
```

Réponse de l'outil :

```json
{
  "operation": "split_column",
  "result": {
    "rows": 2,
    "columns": 5
  },
  "assumptions": [
    "The first record was read as the column names.",
    "A cell gives at most 3 parts, and the last one keeps the rest of the text. Spaces around the parts are removed.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Facture;Jour;Mois;Année;Montant\nF-101;03;02;2026;450,00\nF-102;15;01;2026;120,50"
}
```

La date 03/02/2026 devient 03, 02 et 2026 dans trois colonnes, à la place de la colonne Date. Les zéros sont conservés.

## À savoir

- La dernière partie garde tout le reste du texte. En deux parties, « Anne De La Tour » donne « Anne » et « De La Tour ».
- L'outil coupe toujours à partir de la gauche. Il ne sait pas reconnaître un nom de famille : « Marie Claire Petit » donne « Marie » et « Claire Petit ».
- Une cellule sans le texte cherché reste entière dans la première partie, et les autres sont vides.

## Questions fréquentes

### Comment séparer le prénom et le nom dans un CSV ?

Découpez la colonne à l'espace, en deux parties nommées Prénom et Nom. Relisez ensuite les prénoms et les noms composés, car la coupure se fait au premier espace.

### Comment convertir des dates JJ/MM/AAAA en AAAA-MM-JJ dans un CSV ?

En deux étapes : découpez la date à chaque « / » en jour, mois et année, puis réunissez année, mois et jour avec un tiret grâce à `merge_columns`. Claude peut enchaîner les deux outils dans une même demande.

### Que se passe-t-il si le texte de séparation est absent de la colonne ?

Le texte entier reste dans la première partie, les autres sont vides, et un avertissement dit qu'aucune cellule n'a de deuxième partie. Vérifiez alors le caractère utilisé : un tiret long et un tiret court sont différents.

## Outils proches

- [Fusionner des colonnes CSV : nom et prénom, adresse, date](merge-columns-fusionner-colonnes-csv.md) : `merge_columns`
- [Trier et filtrer un fichier CSV par colonne](sort-filter-trier-filtrer-lignes-csv.md) : `sort_filter`
- [Nettoyer un fichier CSV : espaces en trop, lignes vides, N/A](clean-cells-nettoyer-espaces-lignes-vides.md) : `clean_cells`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
