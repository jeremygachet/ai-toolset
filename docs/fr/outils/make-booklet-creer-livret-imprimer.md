---
title: "Créer un livret à partir d'un PDF, à imprimer et à plier"
description: "Placez les pages d'un PDF dans l'ordre d'un livret : 2 pages par côté de feuille A4 ou Letter, pages blanches ajoutées si besoin, impression recto verso."
lang: fr
---

[English](../../tools/make-booklet-fold-print-double-sided-brochure.md)

# Créer un livret à partir d'un PDF, à imprimer et à plier

`make_booklet` prépare un PDF à imprimer en recto verso puis à plier en deux pour former un livret. Il place deux pages par côté et ajoute des pages blanches pour arriver à un multiple de 4. Un document de 6 pages donne un livret de 8 pages, sur 2 feuilles de papier.

Outil `make_booklet` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `make_booklet` ?

- Imprimer un programme, un guide ou un petit catalogue au format A5 sur du papier A4.
- Fabriquer une maquette de brochure avant l'impression finale.
- Plier une notice en petit format au lieu d'agrafer des feuilles A4.

## Comment lancer `make_booklet` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset fais un livret A4 avec C:/Documents/contrat.pdf, dans C:/Documents/livret.pdf
/toolset prépare C:/Documents/rapport.pdf en livret sur des feuilles A4, avec un trait de pliage, dans C:/Documents/brochure.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset make_booklet C:/Documents/contrat.pdf A4 C:/Documents/livret.pdf
```

## Quels paramètres donner à `make_booklet` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ, avec ses pages dans l'ordre normal de lecture. |
| `sheet_size` | `A4`, `Letter` | Oui | Le format de la feuille avant le pliage. Une feuille A4 pliée donne un livret A5. |
| `margin_pt` | nombre | Non | La marge autour de la feuille, en points. Par défaut : 12 points, soit environ 4,2 mm. |
| `draw_fold_line` | `true` ou `false` | Non | `true` trace une ligne grise à l'endroit du pli. Par défaut : `false`. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `make_booklet`

Vous demandez : « Fais un livret A4 avec le contrat. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "sheet_size": "A4",
  "output_path": "C:/Documents/livret.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "make_booklet",
  "result": {
    "page_count": 4,
    "original_page_count": 6,
    "paper_sheets": 2,
    "blank_pages_added": 2,
    "sides_left_right": [
      "blank|1",
      "2|blank",
      "6|3",
      "4|5"
    ]
  },
  "outputs": [
    "C:/Documents/livret.pdf"
  ],
  "assumptions": [
    "Print double-sided and flip on the short edge. The order is for reading from left to right.",
    "The sheet has a margin of 12 pt."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, or properties such as title and author, nor the links and comments of changed pages. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

Il faut 2 feuilles de papier et 2 pages blanches. `sides_left_right` montre ce qui est imprimé sur chaque côté : la première face porte la page 1 à droite, qui sert de couverture une fois la feuille pliée.

## À savoir

- Imprimez en recto verso avec retournement sur le bord court. Avec le bord long, une face sur deux est à l'envers.
- Toutes les feuilles sont prévues pour être empilées, puis pliées ensemble au milieu.
- L'ordre convient à une lecture de gauche à droite.
- Le nouveau fichier perd les liens, les commentaires, les signets et les propriétés. Un document avec des champs de formulaire est refusé tant qu'il n'est pas figé.
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Pourquoi un livret a-t-il un nombre de pages multiple de 4 ?

Parce qu'une feuille pliée en deux forme 4 pages : deux devant et deux derrière. S'il en manque, `make_booklet` ajoute des pages blanches à la fin.

### Faut-il imprimer un livret sur le bord long ou le bord court ?

Choisissez le bord court dans les réglages de l'imprimante. Les feuilles sont en paysage, et ce choix garde le verso dans le même sens que le recto.

## Outils proches

- [Mettre 2, 4, 6 ou 9 pages par feuille dans un PDF](tile-pages-on-sheets-plusieurs-pages-par-feuille.md) : `tile_pages_on_sheets`
- [Connaître le nombre de pages et le format d'un PDF](page-sizes-nombre-pages-dimensions.md) : `page_sizes`
- [Convertir un PDF en A4, A5, A3 ou Letter](resize-pages-convertir-format-a4-letter.md) : `resize_pages`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
