---
title: "Vérifier un fichier CSV et trouver les lignes mal formées"
description: "Contrôlez la structure d'un CSV avant un import : nombre de champs par ligne, guillemets mal fermés, en-têtes en double et cellules vides."
lang: fr
---

[English](../../tools/validate-csv-check-file-errors-malformed-rows.md)

# Vérifier un fichier CSV et trouver les lignes mal formées

`validate_csv` contrôle la structure d'un fichier CSV et donne le numéro de chaque enregistrement fautif. Il repère les lignes qui ont trop ou trop peu de champs, les guillemets mal fermés, les titres de colonnes vides ou répétés et, si vous le demandez, les cellules vides. Par exemple : « Record 3 has 2 field(s) where 3 are expected ».

Outil `validate_csv` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `validate_csv` ?

- Contrôler un fichier avant de l'importer dans un CRM, une base de données ou un logiciel de comptabilité.
- Comprendre pourquoi un import refuse un fichier ou décale des colonnes.
- Vérifier que toutes les cellules sont remplies et que le fichier a le nombre de colonnes attendu.

## Comment lancer `validate_csv` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset vérifie que C:/Documents/contacts-a-verifier.csv est bien formé
/toolset vérifie que C:/Documents/ventes.csv a exactement 4 colonnes et aucune cellule vide
```

Ou appelez cet outil directement par son nom :

```text
/toolset validate_csv C:/Documents/contacts-a-verifier.csv semicolon true
```

## Quels paramètres donner à `validate_csv` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Le séparateur attendu dans le fichier. `auto` le cherche, mais il vaut mieux le donner : un fichier très abîmé ne permet pas toujours de le trouver. |
| `has_header` | `true` ou `false` | Oui | `true` si le premier enregistrement contient les titres des colonnes, `false` s'il contient déjà des données. |
| `require_unique_headers` | `true` ou `false` | Non | `true` pour signaler deux colonnes du même nom comme une erreur. Par défaut : `true`. À utiliser seulement avec `has_header` à `true`. |
| `allow_empty_cells` | `true` ou `false` | Non | `false` pour compter chaque cellule vide comme une erreur. Par défaut : `true`, elles sont seulement comptées. |
| `min_columns` | nombre entier | Non | Le nombre minimal de colonnes attendu. Sans valeur, il n'y a pas de minimum. |
| `max_columns` | nombre entier | Non | Le nombre maximal de colonnes attendu. Donnez la même valeur que `min_columns` pour exiger un nombre exact. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `validate_csv`

Vous demandez : « Vérifie le fichier C:/Documents/contacts-a-verifier.csv. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contacts-a-verifier.csv",
  "delimiter": "semicolon",
  "has_header": true
}
```

Réponse de l'outil :

```json
{
  "operation": "validate_csv",
  "result": {
    "valid": false,
    "errors": 2,
    "rows": 2,
    "columns": 3,
    "uneven_rows": 1,
    "empty_cells": 0
  },
  "assumptions": [
    "The first record sets how many fields are expected. Records are counted from 1, header included; a cell with line breaks makes them differ from file lines."
  ],
  "untrusted_content": {
    "errors": [
      {
        "record": 1,
        "message": "Duplicate header \"E-mail\" (first seen at column #2)."
      },
      {
        "record": 3,
        "message": "Record 3 has 2 field(s) where 3 are expected."
      }
    ]
  }
}
```

Le fichier a deux erreurs : la colonne « E-mail » existe deux fois, et le troisième enregistrement n'a que 2 champs au lieu de 3.

## À savoir

- L'outil contrôle la structure, pas le contenu : une adresse e-mail fausse ou du texte dans une colonne de montants ne sont pas des erreurs pour lui.
- Le premier enregistrement fixe le nombre de champs attendu. S'il est lui-même faux, les lignes correctes sont signalées à sa place.
- Les numéros sont ceux des enregistrements, titres compris. Ils diffèrent des lignes du fichier si une cellule contient un retour à la ligne.
- Avec un mauvais séparateur, le fichier peut paraître valide avec une seule colonne. L'outil l'indique par un avertissement.

## Questions fréquentes

### Pourquoi une ligne de mon CSV a-t-elle trop de colonnes ?

Le plus souvent, une cellule contient le séparateur sans être entourée de guillemets. Dans un fichier à virgules, la cellule `Paris, France` doit s'écrire `"Paris, France"`.

### Est-ce que validate_csv corrige le fichier ?

Non, il signale seulement les erreurs. Pour retirer les espaces en trop et les lignes vides, utilisez `clean_cells`. Pour un guillemet ou un champ manquant, corrigez la ligne indiquée.

## Outils proches

- [Nettoyer un fichier CSV : espaces en trop, lignes vides, N/A](clean-cells-nettoyer-espaces-lignes-vides.md) : `clean_cells`
- [Analyser un fichier CSV : types, cellules vides, moyenne](analyze-columns-analyser-fichier-csv-statistiques.md) : `analyze_columns`
- [Convertir un CSV virgule en point-virgule, ou en TSV](change-delimiter-convertir-virgule-point-virgule-tsv.md) : `change_delimiter`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
