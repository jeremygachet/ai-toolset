---
title: "Convertir un CSV virgule en point-virgule, ou en TSV"
description: "Changez le séparateur d'un fichier CSV : virgule, point-virgule, tabulation ou barre verticale. Les cellules qui contiennent le séparateur restent intactes."
lang: fr
---

[English](../../tools/change-delimiter-convert-comma-semicolon-tsv.md)

# Convertir un CSV virgule en point-virgule, ou en TSV

`change_delimiter` remplace le séparateur d'un fichier CSV, par exemple la virgule par le point-virgule qu'attend Excel en français, ou par une tabulation pour obtenir un TSV. Il lit vraiment le tableau au lieu de remplacer des caractères : la cellule « Livré; payé » reçoit des guillemets et ne se coupe pas en deux.

Outil `change_delimiter` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `change_delimiter` ?

- Ouvrir dans un Excel français un export américain dont toutes les données tombent dans la première colonne.
- Produire un fichier TSV, ou un fichier à barres verticales, pour un logiciel qui l'exige.
- Remettre un fichier à points-virgules au format à virgules attendu par un service en ligne.

## Comment lancer `change_delimiter` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset convertis C:/Documents/export-virgules.csv en CSV à points-virgules
/toolset transforme C:/Documents/ventes.csv en TSV dans C:/Documents/ventes.tsv
/toolset passe C:/Documents/ventes.csv du point-virgule à la virgule
```

Ou appelez cet outil directement par son nom :

```text
/toolset change_delimiter C:/Documents/export-virgules.csv comma semicolon true
```

## Quels paramètres donner à `change_delimiter` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Le séparateur actuel du fichier. `auto` cherche la virgule, le point-virgule, la tabulation ou la barre verticale. |
| `to_delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space` | Oui | Le séparateur voulu : `semicolon` pour Excel en français, `tab` pour un TSV, `pipe` pour la barre verticale. |
| `has_header` | `true` ou `false` | Oui | `true` si la première ligne contient les titres. Des titres vides ou répétés sont alors renommés, et l'outil le signale. |
| `quote_all` | `true` ou `false` | Non | `true` pour entourer toutes les cellules de guillemets. Par défaut : `false`, seules celles qui en ont besoin en reçoivent. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `change_delimiter`

Vous demandez : « Convertis C:/Documents/export-virgules.csv en CSV à points-virgules. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/export-virgules.csv",
  "delimiter": "comma",
  "to_delimiter": "semicolon",
  "has_header": true
}
```

Réponse de l'outil :

```json
{
  "operation": "change_delimiter",
  "result": {
    "rows": 2,
    "columns": 3,
    "blank_rows_dropped": 0
  },
  "assumptions": [
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Client;Ville;Commentaire\nDurand;Lyon;\"Livré; payé\"\nLefèvre;Orléans;À relancer"
}
```

Les 2 lignes et 3 colonnes sont conservées. Le commentaire « Livré; payé » est entre guillemets, car il contient le nouveau séparateur.

## À savoir

- Seul le séparateur des cellules change. Les nombres gardent leur virgule ou leur point décimal.
- Le fichier enregistré est en UTF-8 sans marque de début. Dans Excel, importez-le en UTF-8 au lieu de l'ouvrir d'un double-clic, sinon les accents peuvent être faux.
- Un ancien export Windows peut être encodé en `windows-1252` : il faut alors l'indiquer dans `encoding`.
- Les lignes vides sont retirées, et l'outil en donne le nombre.

## Questions fréquentes

### Pourquoi Excel met-il tout mon CSV dans une seule colonne ?

Parce que le séparateur du fichier n'est pas celui qu'attend Excel. Avec les réglages français de Windows, Excel attend le point-virgule, alors que beaucoup d'exports utilisent la virgule. Changez le séparateur, ou choisissez-le pendant l'import.

### Quelle est la différence entre CSV et TSV ?

Un TSV sépare les cellules par des tabulations, un CSV par des virgules ou des points-virgules. Le TSV est pratique quand les textes contiennent beaucoup de virgules.

### Peut-on remplacer les virgules par des points-virgules avec Rechercher et remplacer ?

Ce n'est pas sûr : les virgules placées dans un texte ou dans un nombre décimal changent aussi. Il faut un outil qui lit les guillemets du CSV.

## Outils proches

- [Mettre des guillemets dans un CSV ou l'afficher en tableau](format-layout-guillemets-tableau-aligne.md) : `format_layout`
- [Vérifier un fichier CSV et trouver les lignes mal formées](validate-csv-verifier-fichier-erreurs-lignes.md) : `validate_csv`
- [Convertir un CSV en JSON sans perdre les zéros des codes](csv-to-json-convertir-tableau-objets.md) : `csv_to_json`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
