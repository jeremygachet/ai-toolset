---
title: "Nettoyer, trier et fusionner un CSV en une seule passe"
description: "Enchaînez jusqu'à 20 étapes CSV : nettoyer, dédoublonner, combler, trier, fusionner ou découper. Le tableau est lu une fois et écrit une fois."
lang: fr
---

[English](../../tools/transform-csv-csv-several-steps-one-pass.md)

# Nettoyer, trier et fusionner un CSV en une seule passe

`transform_csv` enchaîne plusieurs étapes CSV sur un même tableau, l'une après l'autre : nettoyer les cellules, supprimer les doublons, combler ou retirer les valeurs manquantes, trier et filtrer, fusionner ou découper des colonnes, changer le séparateur ou la mise en page. Le fichier est lu une fois et écrit une fois, et chaque étape travaille sur le tableau que la précédente a donné.

Outil `transform_csv` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `transform_csv` ?

- Préparer un export en une seule demande : supprimer les doublons, puis trier, au lieu de trois appels séparés.
- Enregistrer le résultat dans un seul nouveau fichier, sans les fichiers intermédiaires.
- Tester une chaîne d'étapes sur un petit texte avant de la lancer sur un gros fichier.

## Comment lancer `transform_csv` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset supprime les doublons de C:/Documents/ventes.csv puis trie par montant
/toolset nettoie C:/Documents/contacts-a-nettoyer.csv, retire les lignes vides et enregistre dans C:/Documents/contacts.csv
/toolset en une passe : supprime les doublons, trie par date et découpe la colonne du nom
```

Ou appelez cet outil directement par son nom :

```text
/toolset transform_csv C:/Documents/ventes.csv semicolon true
```

## Quels paramètres donner à `transform_csv` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Ce qui sépare les cellules de l'entrée : `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space` ou `auto`. `auto` le trouve, et échoue quand plusieurs conviennent. C'est le séparateur de toute la chaîne. |
| `has_header` | `true` ou `false` | Non | `true` si la première ligne contient les noms des colonnes. Par défaut : `true`. Les étapes qui nomment des colonnes en ont besoin. |
| `steps` | liste : `operation` `clean_cells`, `handle_duplicates`, `fill_or_drop_missing`, `sort_filter`, `merge_columns`, `split_column`, `change_delimiter`, `format_layout` ; `args` (facultatif) objet | Oui | Les étapes, de 1 à 20, dans l'ordre. Chaque étape est `{"operation": ..., "args": {...}}`. `operation` est l'une de `clean_cells`, `handle_duplicates`, `fill_or_drop_missing`, `sort_filter`, `merge_columns`, `split_column`, `change_delimiter` ou `format_layout`. `args` contient les champs de cet outil, sans `delimiter` ni `has_header`, qui sont donnés une seule fois plus haut. Pour les champs d'une étape, voir la page de l'outil correspondant. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `transform_csv`

Vous demandez : « Supprime les doublons de C:/Documents/ventes.csv, puis trie-le par montant, du plus élevé au plus bas. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/ventes.csv",
  "delimiter": "semicolon",
  "steps": [
    {
      "operation": "handle_duplicates",
      "args": {
        "mode": "remove"
      }
    },
    {
      "operation": "sort_filter",
      "args": {
        "sort_column": "Montant",
        "sort_direction": "desc",
        "sort_type": "number",
        "decimal_separator": "comma"
      }
    }
  ]
}
```

Réponse de l'outil :

```json
{
  "operation": "transform_csv",
  "result": {
    "rows": 4,
    "columns": 4,
    "steps": [
      {
        "step": 1,
        "operation": "handle_duplicates",
        "rows": 4,
        "columns": 4
      },
      {
        "step": 2,
        "operation": "sort_filter",
        "rows": 4,
        "columns": 4
      }
    ]
  },
  "assumptions": [
    "The first record was read as the column names.",
    "Step 1 (handle_duplicates): Rows are duplicates when all columns are the same. Capitals count; accents and spaces count.",
    "Step 1 (handle_duplicates): The first row of each group is kept.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong.",
    "rows does not count the header. The steps run in order, and each one reads the table that the step before gave."
  ],
  "untrusted_content": "Client;Ville;Montant;Date\nPetit;Paris;2300,10;2026-12-15\nDurand;Lyon;1200,50;2026-12-03\nMartin;Nîmes;450,25;2026-12-01\nLefèvre;Orléans;80,00;2026-12-10"
}
```

Deux étapes ont tourné sur une seule lecture du fichier. La première a supprimé la ligne en double, donc 5 lignes sont devenues 4. La seconde a trié les montants comme des nombres avec une virgule décimale : 2300,10 vient en premier. Le tableau est dans `untrusted_content`. Ajoutez `output_path` pour l'enregistrer dans un nouveau fichier.

## À savoir

- Les étapes s'exécutent dans l'ordre, et chacune lit le tableau que la précédente a donné. Mettez un tri après le nettoyage, et non avant.
- Si une étape échoue, rien n'est écrit. L'erreur nomme l'étape, comme `Step 2 (sort_filter)`, et indique le champ à corriger.
- Les étapes `analyze_columns`, `validate_csv`, `csv_to_json` et `json_to_csv` ne font pas partie d'une chaîne : elles ne donnent pas de tableau.
- Un fichier existant n'est jamais remplacé. Le fichier enregistré est en UTF-8 sans marque d'ordre des octets : importez-le en UTF-8 dans Excel.
- `rows` ne compte pas la ligne d'en-tête.

## Questions fréquentes

### Quelle est la différence avec lancer les outils un par un ?

Le tableau est lu une fois et écrit une fois : une chaîne d'étapes est donc plus rapide et ne laisse aucun fichier intermédiaire. Le résultat est le même que si l'on lançait les mêmes outils dans l'ordre.

### Combien d'étapes puis-je enchaîner ?

De 1 à 20. Si vous en avez davantage, lancez une seconde demande sur le fichier que la première a enregistré.

### Quels champs prend une étape ?

Ceux de son outil, sauf `delimiter` et `has_header`. Par exemple, `sort_filter` prend `sort_column`, `sort_direction`, `sort_type` et `decimal_separator`. La page de chaque outil les liste.

## Outils proches

- [Supprimer les doublons d'un fichier CSV](handle-duplicates-supprimer-doublons-csv.md) : `handle_duplicates`
- [Trier et filtrer un fichier CSV par colonne](sort-filter-trier-filtrer-lignes-csv.md) : `sort_filter`
- [Nettoyer un fichier CSV : espaces en trop, lignes vides, N/A](clean-cells-nettoyer-espaces-lignes-vides.md) : `clean_cells`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

### Toolset 2, 21 décembre 2026

- Nouvel outil.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
