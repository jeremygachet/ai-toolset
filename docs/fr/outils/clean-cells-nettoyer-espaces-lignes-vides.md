---
title: "Nettoyer un fichier CSV : espaces en trop, lignes vides, N/A"
description: "Retirez les espaces en trop et les lignes vides d'un CSV, videz les cellules N/A ou null, et mettez le texte en majuscules ou minuscules au besoin."
lang: fr
---

[English](../../tools/clean-cells-remove-extra-spaces-empty-rows.md)

# Nettoyer un fichier CSV : espaces en trop, lignes vides, N/A

`clean_cells` nettoie toutes les cellules d'un fichier CSV en une fois : espaces au début et à la fin, espaces répétés, lignes vides. Sur demande, il vide aussi les cellules « N/A » ou « null » et change la casse. Par exemple, une cellule qui contient « Élodie   Martin » avec des espaces autour devient « Élodie Martin ».

Outil `clean_cells` de [Toolset](../toolset.md), famille [Tableaux CSV](../toolset.md#tableaux-csv). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `clean_cells` ?

- Préparer une liste de contacts saisie à la main avant un import ou un publipostage.
- Retirer les espaces invisibles qui empêchent de rapprocher deux fichiers ou de trouver des doublons.
- Remplacer les « n/a », « null » et « - » d'un export par de vraies cellules vides.

## Comment lancer `clean_cells` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset nettoie les espaces et les lignes vides de C:/Documents/contacts-a-nettoyer.csv
/toolset nettoie C:/Documents/contacts-a-nettoyer.csv et vide les cellules n/a
/toolset mets le texte de C:/Documents/ventes.csv en majuscules dans C:/Documents/ventes-majuscules.csv
```

Ou appelez cet outil directement par son nom :

```text
/toolset clean_cells C:/Documents/contacts-a-nettoyer.csv semicolon true
```

## Quels paramètres donner à `clean_cells` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `text` | texte | L'un des deux | Le contenu lui-même, s'il est court. Donnez `text` ou `path`, pas les deux. |
| `path` | texte | L'un des deux | Le chemin complet du fichier à lire, à la place de `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | Non | L'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`. |
| `delimiter` | `comma`, `semicolon`, `tab`, `pipe`, `colon`, `space`, `auto` | Oui | Le séparateur des cellules, qui reste le même dans le résultat. `auto` le cherche dans le fichier. |
| `has_header` | `true` ou `false` | Oui | `true` si la première ligne contient les titres. Leurs espaces en trop sont retirés, mais ils ne changent pas de casse. |
| `trim_cells` | `true` ou `false` | Non | Retire les espaces au début et à la fin des cellules. Par défaut : `true`. |
| `collapse_spaces` | `true` ou `false` | Non | Remplace plusieurs espaces ou tabulations de suite par un seul espace. Par défaut : `true`. |
| `remove_empty_rows` | `true` ou `false` | Non | Supprime les lignes dont toutes les cellules sont vides. Par défaut : `true`. |
| `normalize_nulls` | `true` ou `false` | Non | Vide les cellules qui contiennent seulement null, na, n/a, nan, none, nil ou -, en majuscules ou en minuscules. Par défaut : `false`. |
| `strip_zero_width` | `true` ou `false` | Non | Retire les caractères invisibles de largeur nulle. Peut casser certains émojis et des mots persans. Par défaut : `false`. |
| `text_case` | `none`, `lower`, `upper`, `title` | Non | Change la casse des cellules : `lower` (minuscules), `upper` (majuscules), `title` (majuscule au début de chaque mot) ou `none` (aucun changement). Par défaut : `none`. |
| `quote_all` | `true` ou `false` | Non | `true` pour mettre toutes les cellules entre guillemets. Par défaut : `false`. |
| `line_ending` | `lf`, `crlf` | Non | La fin de ligne du résultat : `lf` (Linux, macOS) ou `crlf` (Windows). Par défaut : `lf`. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `clean_cells`

Vous demandez : « Nettoie C:/Documents/contacts-a-nettoyer.csv et vide les cellules n/a. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contacts-a-nettoyer.csv",
  "delimiter": "semicolon",
  "has_header": true,
  "normalize_nulls": true
}
```

Réponse de l'outil :

```json
{
  "operation": "clean_cells",
  "result": {
    "rows_in": 3,
    "rows_out": 2,
    "cells_trimmed": 2,
    "cells_with_spaces_collapsed": 1,
    "empty_rows_removed": 1,
    "cells_emptied": 1
  },
  "assumptions": [
    "Cleaning done: spaces around cells removed; several spaces or tabs made one (non-breaking spaces inside a cell stay); empty rows removed; null, na, n/a, nan, none, nil and - emptied.",
    "A file saved with output_path is UTF-8 without BOM. In Excel, import it as \"65001: Unicode (UTF-8)\", or accents will be wrong."
  ],
  "untrusted_content": "Nom;Ville;Téléphone\nÉlodie Martin;Nantes;\nKarim Benali;Lille;01 99 00 12 34"
}
```

Deux cellules ont perdu les espaces qui les entouraient, une avait des espaces répétés, une ligne vide a disparu et le « n/a » est devenu une cellule vide. Il reste 2 contacts sur 3 lignes.

## À savoir

- Les espaces insécables placés à l'intérieur d'une cellule restent, par exemple entre les milliers d'un montant.
- Avec `title`, les autres lettres passent en minuscules : SNCF devient Sncf.
- Le nettoyage porte sur toutes les colonnes : on ne peut pas en choisir une seule.
- Un résultat enregistré est en UTF-8 sans marque de début. Dans Excel, importez-le en choisissant UTF-8, sinon les accents seront faux.

## Questions fréquentes

### Comment supprimer les lignes vides d'un fichier CSV ?

Lancez `clean_cells` sur le fichier : il les supprime par défaut. Une ligne qui ne contient que des séparateurs, comme `;;`, compte aussi comme vide.

### Pourquoi deux noms identiques ne sont-ils pas reconnus comme égaux ?

Souvent à cause d'un espace en trop à la fin ou au milieu d'une des deux cellules. Nettoyez d'abord le fichier, puis comparez ou cherchez les doublons.

## Outils proches

- [Supprimer les doublons d'un fichier CSV](handle-duplicates-supprimer-doublons-csv.md) : `handle_duplicates`
- [Remplir les cellules vides d'un CSV ou supprimer ces lignes](fill-or-drop-missing-remplir-cellules-vides.md) : `fill_or_drop_missing`
- [Voir les espaces insécables et caractères invisibles](show-whitespace-afficher-espaces-insecables-tabulations.md) : `show_whitespace`

## Notes de version

### Toolset 2.1, 21 décembre 2026

- Plus rapide quand vous donnez du texte au lieu d'un fichier : l'appel tourne maintenant dans le premier processus, en 130 ms environ au lieu de 220 ms.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
