---
title: "Analyser un fichier CSV : types, cellules vides, moyenne"
description: "Dressez le bilan d'un CSV : nombre de lignes, type de chaque colonne, cellules vides, lignes en double, minimum, maximum, moyenne et médiane."
lang: fr
---

[English](../../tools/analyze-columns-csv-statistics-mean-median.md)

# Analyser un fichier CSV : types, cellules vides, moyenne

`analyze_columns` décrit un fichier CSV colonne par colonne : type des données, cellules remplies et vides, valeurs distinctes, valeurs les plus fréquentes. Pour les colonnes de nombres, il donne aussi le minimum, le maximum, la moyenne, la médiane et l'écart-type. Pour les montants 80,00, 450,25, 1200,50, 1200,50 et 2300,10, il trouve une moyenne de 1 046,27 et une médiane de 1 200,50.

Outil `analyze_columns` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `analyze_columns` ?

- Découvrir un export inconnu avant de travailler dessus : combien de lignes, quelles colonnes, quels types.
- Repérer les colonnes incomplètes et les lignes en double dans un fichier client.
- Obtenir vite la moyenne et la médiane d'une colonne de montants sans ouvrir un tableur.
- Voir qu'une colonne de nombres est lue comme du texte à cause de son écriture.

## Comment lancer `analyze_columns` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset analyse les colonnes de C:/Documents/ventes.csv
/toolset donne la moyenne et la médiane des montants de C:/Documents/ventes.csv
/toolset quelles colonnes ont des cellules vides dans C:/Documents/heures-semaine.csv ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset analyze_columns C:/Documents/ventes.csv semicolon true comma
```

## Quels paramètres donner à `analyze_columns` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Le séparateur des cellules : virgule, point-virgule, tabulation, barre verticale, deux-points ou espace. `auto` cherche parmi les quatre premiers et s'arrête si plusieurs conviennent. |
| `has_header` | `true` ou `false` | Oui | `true` si la première ligne contient les noms des colonnes. Avec `false`, les colonnes s'appellent `col_1`, `col_2`, etc. |
| `decimal_separator` | `point`, `comma` | Oui | L'écriture des décimales dans le fichier : `comma` pour 12,5 ou `point` pour 12.5. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `analyze_columns`

Vous demandez : « Analyse les heures de C:/Documents/heures-semaine.csv. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/heures-semaine.csv",
  "delimiter": "semicolon",
  "has_header": true,
  "decimal_separator": "comma"
}
```

Réponse de l'outil :

```json
{
  "operation": "analyze_columns",
  "result": {
    "rows": 4,
    "columns": 2,
    "complete_percent": 87.5,
    "empty_cells": 1,
    "extra_copies_of_rows": 0,
    "blank_rows_ignored": 0
  },
  "assumptions": [
    "The standard deviation is that of a sample (n-1).",
    "Codes with a leading zero count as text, and so do dates that are not written like 2025-01-31."
  ],
  "untrusted_content": {
    "columns": [
      {
        "name": "Semaine",
        "type": "text",
        "filled": 4,
        "empty": 0,
        "distinct": 4,
        "shortest": 2,
        "longest": 2
      },
      {
        "name": "Heures",
        "type": "number",
        "filled": 3,
        "empty": 1,
        "distinct": 3,
        "minimum": 35.5,
        "maximum": 38.5,
        "mean": 37,
        "median": 37,
        "sample_standard_deviation": 1.5
      }
    ]
  }
}
```

Le fichier a 4 lignes et une cellule vide, donc 87,5 % de ses cellules sont remplies. Les trois valeurs connues de la colonne Heures ont une moyenne et une médiane de 37.

## À savoir

- Un montant écrit `1 200,50` ou `1200 €` n'est pas lu comme un nombre : sa colonne est alors classée en texte et n'a pas de moyenne.
- Seules les dates écrites AAAA-MM-JJ, avec ou sans heure, sont reconnues comme des dates. Une colonne de dates JJ/MM/AAAA est classée en texte.
- Les codes qui commencent par un zéro, comme le code postal 01000, sont classés en texte. C'est voulu : ce ne sont pas des quantités.
- L'écart-type est celui d'un échantillon (division par n - 1).

## Questions fréquentes

### Pourquoi ma colonne de montants est-elle reconnue comme du texte ?

Au moins une cellule n'est pas un nombre simple. Les causes fréquentes sont un espace entre les milliers, un symbole € ou un séparateur décimal différent de celui indiqué. Écrivez les montants sous la forme 1200,50 et relancez l'analyse.

### Les cellules vides comptent-elles dans la moyenne d'une colonne ?

Non. La moyenne, la médiane et l'écart-type portent seulement sur les cellules remplies. Le nombre de cellules vides est donné à part, dans `empty`.

### Comment connaître les valeurs les plus fréquentes d'une colonne CSV ?

Regardez `most_common` dans la réponse. L'outil y liste jusqu'à cinq valeurs présentes plus d'une fois, avec leur nombre d'apparitions.

## Outils proches

- [Vérifier un fichier CSV et trouver les lignes mal formées](validate-csv-verifier-fichier-erreurs-lignes.md) : `validate_csv`
- [Remplir les cellules vides d'un CSV ou supprimer ces lignes](fill-or-drop-missing-remplir-cellules-vides.md) : `fill_or_drop_missing`
- [Calculer moyenne, médiane, écart-type et quartiles d'une série](statistics-moyenne-mediane-ecart-type.md) : `statistics`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
