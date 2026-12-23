---
title: "Mettre 2, 4, 6 ou 9 pages par feuille dans un PDF"
description: "Placez plusieurs pages d'un PDF sur une même feuille A4 ou Letter pour économiser du papier, avec marges, espace entre les pages et cadres au choix."
lang: fr
---

[English](../../tools/tile-pages-on-sheets-n-up-printing-paper-saving.md)

# Mettre 2, 4, 6 ou 9 pages par feuille dans un PDF

`tile_pages_on_sheets` réduit les pages d'un PDF et en place 2, 4, 6 ou 9 sur chaque feuille A4 ou Letter. Le résultat est un nouveau PDF, prêt à imprimer. Un contrat de 6 pages à raison de 2 pages par feuille donne 3 pages A4 en paysage.

Outil `tile_pages_on_sheets` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `tile_pages_on_sheets` ?

- Imprimer un long document en utilisant moins de papier.
- Distribuer les diapositives d'une présentation, à 6 par feuille.
- Faire une planche de vignettes pour relire une mise en page d'un coup d'œil.

## Comment lancer `tile_pages_on_sheets` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset 2 pages par feuille A4 pour C:/Documents/contrat.pdf, dans C:/Documents/eco.pdf
/toolset mets 4 pages par feuille A4 de C:/Documents/rapport.pdf, avec un cadre autour de chacune, dans C:/Documents/rapport-4.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset tile_pages_on_sheets C:/Documents/contrat.pdf 2 A4 C:/Documents/eco.pdf
```

## Quels paramètres donner à `tile_pages_on_sheets` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ. |
| `pages_per_sheet` | `2`, `4`, `6`, `9` | Oui | Le nombre de pages sur chaque feuille. |
| `sheet_size` | `A4`, `Letter` | Oui | Le format de la feuille. |
| `orientation` | `auto`, `portrait`, `landscape` | Non | Le sens de la feuille : `portrait`, `landscape` (paysage) ou `auto`. Par défaut : `auto`, paysage pour 2 et 6 pages, portrait pour 4 et 9. |
| `margin_pt` | nombre | Non | La marge autour de la feuille, en points. Par défaut : 18 points, soit 6,35 mm. |
| `gutter_pt` | nombre | Non | L'espace entre les pages, en points. Par défaut : 10 points, soit environ 3,5 mm. |
| `draw_borders` | `true` ou `false` | Non | `true` trace un cadre gris à l'emplacement de chaque page. Par défaut : `false`. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `tile_pages_on_sheets`

Vous demandez : « Mets le contrat sur des feuilles A4, 2 pages par feuille. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "pages_per_sheet": 2,
  "sheet_size": "A4",
  "output_path": "C:/Documents/contrat-2-par-feuille.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "tile_pages_on_sheets",
  "result": {
    "page_count": 3,
    "original_page_count": 6,
    "empty_places_on_last_sheet": 0,
    "page_sizes": [
      {
        "pages": "1-3",
        "size": "297 x 210 mm"
      }
    ]
  },
  "outputs": [
    "C:/Documents/contrat-2-par-feuille.pdf"
  ],
  "assumptions": [
    "Pages run from left to right, then down. Each page of the new file is one side of a sheet.",
    "The sheet has a margin of 18 pt, and 10 pt between the pages."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, or properties such as title and author, nor the links and comments of changed pages. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

Les 6 pages tiennent sur 3 feuilles A4 en paysage, sans emplacement vide. Si vous imprimez en recto verso, il faut 2 feuilles de papier.

## À savoir

- Les pages vont de gauche à droite, puis de haut en bas. Ce n'est pas un livret à plier : pour cela, utilisez `make_booklet`.
- Avec les marges par défaut, une page A4 est réduite à environ 66 % de sa taille à 2 par feuille, et à 46 % à 4 par feuille.
- Le nouveau fichier perd les liens, les commentaires, les signets et les propriétés. Un document avec des champs de formulaire est refusé tant qu'il n'est pas figé.
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Comment imprimer 2 pages A4 sur une feuille A4 ?

Demandez 2 pages par feuille A4 et imprimez le fichier obtenu à sa taille réelle. Chaque page est réduite aux deux tiers environ, et la feuille est en paysage.

### Peut-on mettre 3 ou 8 pages par feuille ?

Non, l'outil accepte seulement 2, 4, 6 ou 9 pages par feuille. Toute autre valeur est refusée.

## Outils proches

- [Créer un livret à partir d'un PDF, à imprimer et à plier](make-booklet-creer-livret-imprimer.md) : `make_booklet`
- [Dupliquer une page ou tout un PDF dans le même fichier](duplicate-pages-repeter-document-pages.md) : `duplicate_pages`
- [Convertir un PDF en A4, A5, A3 ou Letter](resize-pages-convertir-format-a4-letter.md) : `resize_pages`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
