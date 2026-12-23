---
title: "Remplir les cellules vides d'un CSV ou supprimer ces lignes"
description: "Complétez les valeurs manquantes d'un CSV par une valeur fixe, la moyenne, la médiane ou la cellule voisine, ou retirez les lignes incomplètes."
lang: fr
---

[English](../../tools/fill-or-drop-missing-replace-empty-cells-csv.md)

# Remplir les cellules vides d'un CSV ou supprimer ces lignes

`fill_or_drop_missing` traite les valeurs manquantes d'un fichier CSV. Il remplit les cellules vides avec une valeur fixe, la moyenne, la médiane, la valeur la plus fréquente ou la cellule du dessus ou du dessous, ou bien il supprime les lignes concernées. Par exemple, entre 35,5, une cellule vide, 38,5 et 37, la moyenne donne 37.

Outil `fill_or_drop_missing` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `fill_or_drop_missing` ?

- Recopier vers le bas une région ou un service écrit seulement sur la première ligne de chaque groupe.
- Compléter une série de mesures avant un calcul.
- Écarter les contacts sans adresse e-mail avant un import.
- Remplacer les vides par « non communiqué » ou par 0.

## Comment lancer `fill_or_drop_missing` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset remplis les heures vides de C:/Documents/heures-semaine.csv avec la moyenne
/toolset supprime les lignes sans valeur dans la colonne Heures de C:/Documents/heures-semaine.csv
/toolset remplace les cellules vides de C:/Documents/heures-semaine.csv par 0
```

Ou appelez cet outil directement par son nom :

```text
/toolset fill_or_drop_missing C:/Documents/heures-semaine.csv semicolon fill_mean Heures comma
```

## Quels paramètres donner à `fill_or_drop_missing` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Le séparateur des cellules. La première ligne du fichier est toujours lue comme celle des titres. |
| `strategy` | `drop_row`, `fill_value`, `fill_mean`, `fill_median`, `fill_mode`, `fill_from_previous`, `fill_from_next` | Oui | Le traitement : supprimer la ligne (`drop_row`), ou remplir avec une valeur (`fill_value`), la moyenne (`fill_mean`), la médiane (`fill_median`), la valeur la plus fréquente (`fill_mode`), la cellule du dessus (`fill_from_previous`) ou du dessous (`fill_from_next`). |
| `columns` | liste : texte | Non | Les colonnes à traiter. Par défaut : toutes. Pour une moyenne ou une médiane, choisissez seulement des colonnes de nombres. |
| `fill_value` | texte | Non | Le texte à écrire dans les cellules vides. Obligatoire avec la stratégie `fill_value`, refusé avec les autres. |
| `missing_markers` | liste : texte | Non | Des textes à traiter aussi comme des vides, par exemple `NA` ou `n/a`. Par défaut : seulement les cellules vides. |
| `decimal_separator` | `point`, `comma` | Non | L'écriture des décimales : `comma` pour 35,5 ou `point` pour 35.5. Obligatoire avec `fill_mean` et `fill_median`. |
| `decimals` | nombre entier | Non | Le nombre de décimales de la moyenne ou de la médiane, de 0 à 10. Par défaut : aucune limite. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `fill_or_drop_missing`

Vous demandez : « Remplis les heures vides de C:/Documents/heures-semaine.csv avec la moyenne. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/heures-semaine.csv",
  "delimiter": "semicolon",
  "strategy": "fill_mean",
  "columns": [
    "Heures"
  ],
  "decimal_separator": "comma"
}
```

Réponse de l'outil :

```json
{
  "operation": "fill_or_drop_missing",
  "result": {
    "missing_cells_before": 1,
    "missing_cells_after": 0,
    "cells_filled": 1,
    "rows_dropped": 0,
    "blank_lines_dropped": 0
  },
  "assumptions": [
    "The first record was read as the column names.",
    "Only empty cells count as missing, so texts such as NA are kept.",
    "The mean or median is taken from the filled cells of the same column."
  ],
  "untrusted_content": "Semaine;Heures\nS1;35,5\nS2;37\nS3;38,5\nS4;37"
}
```

La semaine S2 n'avait pas de valeur. Elle reçoit 37, la moyenne de 35,5, 38,5 et 37.

## À savoir

- Une valeur ajoutée est une estimation, pas une mesure. L'outil ne la marque pas dans le fichier : notez quelles lignes ont été complétées.
- Pour une moyenne ou une médiane, `1 200,50` avec un espace et `1200 €` ne sont pas lus comme des nombres : l'outil s'arrête et cite la cellule.
- Avec `fill_from_previous`, une cellule vide au tout début de la colonne reste vide, car rien ne se trouve au-dessus d'elle.

## Questions fréquentes

### Faut-il remplacer les valeurs manquantes par la moyenne ou par la médiane ?

La médiane résiste mieux aux valeurs extrêmes, comme un très gros montant isolé. La moyenne convient à des valeurs réparties de façon régulière. Dans les deux cas, la dispersion réelle des données est sous-estimée.

### Comment recopier la valeur du dessus dans les cellules vides ?

Demandez de remplir la colonne avec la valeur précédente : c'est la stratégie `fill_from_previous`. Elle est utile pour un tableau où un titre de groupe n'est écrit qu'une fois.

### Comment traiter les « N/A » comme des cellules vides ?

Précisez-le dans votre demande, par exemple « traite N/A comme vide ». L'outil les prend en compte sans distinguer majuscules et minuscules, en plus des cellules vraiment vides.

## Outils proches

- [Analyser un fichier CSV : types, cellules vides, moyenne](analyze-columns-analyser-fichier-csv-statistiques.md) : `analyze_columns`
- [Nettoyer un fichier CSV : espaces en trop, lignes vides, N/A](clean-cells-nettoyer-espaces-lignes-vides.md) : `clean_cells`
- [Calculer moyenne, médiane, écart-type et quartiles d'une série](statistics-moyenne-mediane-ecart-type.md) : `statistics`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
