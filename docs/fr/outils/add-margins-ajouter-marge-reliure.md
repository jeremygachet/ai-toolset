---
title: "Ajouter des marges à un PDF, par exemple pour la reliure"
description: "Agrandissez les pages d'un PDF avec une marge différente de chaque côté, en mm ou en pouces, blanche ou en couleur. Le contenu garde sa taille d'origine."
lang: fr
---

[English](../../tools/add-margins-binding-gutter-extra-space.md)

# Ajouter des marges à un PDF, par exemple pour la reliure

`add_margins` ajoute de l'espace autour des pages d'un PDF, avec une mesure pour chaque côté. Les pages grandissent et leur contenu garde sa taille. Par exemple, 15 mm ajoutés à gauche d'une page A4 donnent une page de 225 × 297 mm, avec de la place pour une reliure.

Outil `add_margins` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `add_margins` ?

- Laisser de la place à gauche pour des perforations ou une reliure.
- Créer une colonne libre à droite pour annoter un texte à la main.
- Entourer une page d'un fond de couleur.

## Comment lancer `add_margins` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset ajoute 15 mm à gauche de C:/Documents/contrat.pdf, dans C:/Documents/relie.pdf
/toolset ajoute 4 cm à droite de C:/Documents/contrat.pdf pour mes notes, rien ailleurs, dans C:/Documents/notes.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset add_margins C:/Documents/contrat.pdf 0 0 0 15 mm C:/Documents/relie.pdf
```

## Quels paramètres donner à `add_margins` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ. |
| `top` | nombre | Oui | L'espace à ajouter en haut. `0` pour ne rien ajouter. |
| `right` | nombre | Oui | L'espace à ajouter à droite. |
| `bottom` | nombre | Oui | L'espace à ajouter en bas. |
| `left` | nombre | Oui | L'espace à ajouter à gauche. |
| `unit` | `pt`, `mm`, `in` | Oui | L'unité des quatre mesures : `mm`, `in` (pouce, 25,4 mm) ou `pt` (point, 1/72 de pouce). |
| `pages` | texte | Non | Les pages à agrandir, comme `"1-3,5"`, `odd` (impaires) ou `even` (paires), chacune nommée une fois. Par défaut : toutes les pages. |
| `background_color` | texte | Non | La couleur des marges, au format `#RRGGBB`, comme `#F2F2F2` pour un gris clair. Par défaut : blanc. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `add_margins`

Vous demandez : « Ajoute 15 mm à gauche du contrat pour la reliure. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "top": 0,
  "right": 0,
  "bottom": 0,
  "left": 15,
  "unit": "mm",
  "output_path": "C:/Documents/contrat-relie.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "add_margins",
  "result": {
    "page_count": 6,
    "changed_pages": "1-6",
    "page_sizes": [
      {
        "pages": "1-6",
        "size": "225 x 297 mm"
      }
    ]
  },
  "outputs": [
    "C:/Documents/contrat-relie.pdf"
  ],
  "assumptions": [
    "Every page changes, because pages was not given.",
    "The pages grow: their content keeps its size.",
    "The new margins are white."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, or properties such as title and author, nor the links and comments of changed pages. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

Les 6 pages passent de 210 à 225 mm de large. La nouvelle bande de 15 mm est blanche, et le texte n'a pas rétréci.

## À savoir

- La page finale est plus grande que le papier de départ. Pour imprimer sur de l'A4, enchaînez avec `resize_pages`.
- Les pages changées perdent leurs liens et leurs commentaires. Le fichier perd ses signets, ses pièces jointes et ses propriétés, et les signatures ne sont plus valides.
- Une page avec des champs de formulaire est refusée. Figez d'abord le formulaire avec `flatten_form_fields`.
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Comment ajouter une marge de reliure et rester en A4 ?

Ajoutez d'abord la marge, puis ramenez le résultat en A4 avec `resize_pages`. Avec 15 mm de plus à gauche, le contenu est réduit à environ 93 % de sa taille.

### Comment mettre la marge de reliure du bon côté en recto verso ?

Faites deux passages : la marge à gauche sur les pages impaires (`odd`), puis la marge à droite sur les pages paires (`even`) du premier résultat.

## Outils proches

- [Rogner un PDF : couper les bords des pages en mm](crop-pages-rogner-marges-bords.md) : `crop_pages`
- [Convertir un PDF en A4, A5, A3 ou Letter](resize-pages-convertir-format-a4-letter.md) : `resize_pages`
- [Aplatir un formulaire PDF pour le rendre non modifiable](flatten-form-fields-aplatir-formulaire-rempli.md) : `flatten_form_fields`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
