---
title: "Convertir un PDF en A4, A5, A3 ou Letter"
description: "Changez le format des pages d'un PDF : de Letter à A4, d'A4 à A5 ou vers une taille sur mesure. Le contenu est mis à l'échelle sans être déformé."
lang: fr
---

[English](../../tools/resize-pages-change-paper-size-a4-letter.md)

# Convertir un PDF en A4, A5, A3 ou Letter

`resize_pages` met toutes les pages d'un PDF au même format : A3, A4, A5, Letter, Legal, Tabloid ou une taille en mm, en pouces ou en points. Par défaut, le contenu est agrandi ou réduit sans déformation et centré. Une lettre américaine de 215,9 × 279,4 mm devient ainsi une page A4 de 210 × 297 mm.

Outil `resize_pages` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `resize_pages` ?

- Imprimer sur du papier A4 un document américain au format Letter.
- Réduire un document A4 en A5 pour un carnet ou un encart.
- Donner le même format à toutes les pages d'un dossier fusionné.

## Comment lancer `resize_pages` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset passe C:/Documents/lettre-us.pdf au format A4 dans C:/Documents/lettre-a4.pdf
/toolset mets C:/Documents/contrat.pdf en A5 dans C:/Documents/contrat-a5.pdf
/toolset mets C:/Documents/rapport.pdf en pages de 200 x 200 mm dans C:/Documents/carre.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset resize_pages C:/Documents/lettre-us.pdf A4 C:/Documents/lettre-a4.pdf
```

## Quels paramètres donner à `resize_pages` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ. |
| `page_size` | `A3`, `A4`, `A5`, `Letter`, `Legal`, `Tabloid`, `custom` | Oui | Le format voulu. `Letter`, `Legal` et `Tabloid` sont des formats américains. `custom` sert pour une taille libre, avec `width`, `height` et `unit`. |
| `width` | nombre | Non | La largeur des pages, seulement avec `custom` et obligatoire dans ce cas. Au moins 12,7 mm. |
| `height` | nombre | Non | La hauteur des pages, seulement avec `custom` et obligatoire dans ce cas. Au moins 12,7 mm. |
| `unit` | `pt`, `mm`, `in` | Non | L'unité de `width` et `height`, seulement avec `custom` : `mm`, `in` (pouce) ou `pt` (point, 1/72 de pouce). |
| `orientation` | `auto`, `portrait`, `landscape` | Non | `portrait`, `landscape` (paysage) ou `auto`. Par défaut : `auto`, chaque page garde son sens ; une taille `custom` garde sa largeur et sa hauteur. |
| `fit` | `contain`, `cover`, `stretch` | Non | La façon de placer le contenu. `contain` garde toute la page visible, avec des bords blancs si besoin. `cover` remplit la page et coupe ce qui dépasse. `stretch` remplit la page en déformant. Par défaut : `contain`. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `resize_pages`

Vous demandez : « Passe cette lettre américaine au format A4. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/lettre-us.pdf",
  "page_size": "A4",
  "output_path": "C:/Documents/lettre-a4.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "resize_pages",
  "result": {
    "page_count": 1,
    "page_sizes": [
      {
        "pages": "1",
        "size": "210 x 297 mm"
      }
    ]
  },
  "outputs": [
    "C:/Documents/lettre-a4.pdf"
  ],
  "assumptions": [
    "The content is scaled evenly and centred, with white borders where the proportions differ.",
    "Each page stays portrait or landscape, as it was."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, or properties such as title and author, nor the links and comments of changed pages. Signatures are no longer valid. \"lettre-us.pdf\" has a title or author."
  ]
}
```

La page mesure maintenant 210 × 297 mm. Son contenu est réduit à environ 97 % et centré, avec une bande blanche d'environ 1,3 cm en haut et en bas.

## À savoir

- Toutes les pages changent : l'outil ne permet pas d'en choisir quelques-unes.
- Le nouveau fichier perd les liens, les commentaires, les signets, les pièces jointes et les propriétés. Les signatures ne sont plus valides.
- Un document avec des champs de formulaire est refusé. Figez-le d'abord avec `flatten_form_fields`.
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Quelle est la différence entre A4 et Letter ?

Une page A4 mesure 210 × 297 mm. Une page Letter mesure 215,9 × 279,4 mm : elle est un peu plus large et plus courte. Letter est le format courant aux États-Unis.

### Peut-on convertir un PDF portrait en paysage ?

Oui, avec `orientation` sur `landscape`, mais le contenu est alors réduit et entouré de blanc, sans être tourné. Pour tourner la page avec son contenu, utilisez `rotate_pages`.

## Outils proches

- [Connaître le nombre de pages et le format d'un PDF](page-sizes-nombre-pages-dimensions.md) : `page_sizes`
- [Ajouter des marges à un PDF, par exemple pour la reliure](add-margins-ajouter-marge-reliure.md) : `add_margins`
- [Mettre 2, 4, 6 ou 9 pages par feuille dans un PDF](tile-pages-on-sheets-plusieurs-pages-par-feuille.md) : `tile_pages_on_sheets`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
