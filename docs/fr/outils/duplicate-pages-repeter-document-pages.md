---
title: "Dupliquer une page ou tout un PDF dans le même fichier"
description: "Répétez un PDF entier de 2 à 20 fois, ou choisissez le nombre d'exemplaires de chaque page. Pratique pour imprimer plusieurs copies en un seul lancement."
lang: fr
---

[English](../../tools/duplicate-pages-repeat-copies-whole-document.md)

# Dupliquer une page ou tout un PDF dans le même fichier

`duplicate_pages` répète des pages à l'intérieur d'un nouveau PDF. Vous pouvez répéter le document entier, de 2 à 20 fois, ou donner un nombre d'exemplaires pour chaque page. Une annexe de 2 pages répétée 3 fois donne un fichier de 6 pages, original compris.

Outil `duplicate_pages` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `duplicate_pages` ?

- Préparer un fichier d'impression avec plusieurs exemplaires d'un bon ou d'un formulaire.
- Doubler seulement la page à signer d'un contrat.
- Répéter une fiche d'exercice avant d'en mettre plusieurs par feuille.

## Comment lancer `duplicate_pages` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset répète 3 fois C:/Documents/annexe.pdf dans C:/Documents/annexe-x3.pdf
/toolset dans C:/Documents/annexe.pdf, mets la page 1 en deux exemplaires et la page 2 en un seul, dans C:/Documents/copies.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset duplicate_pages C:/Documents/annexe.pdf 3 C:/Documents/annexe-x3.pdf
```

## Quels paramètres donner à `duplicate_pages` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ. |
| `repeat_count` | nombre entier | Non | Le nombre total de fois où le document entier apparaît, de 2 à 20, la première comprise. Donnez `repeat_count` ou `page_copies`, pas les deux. |
| `page_copies` | liste : nombre entier | Non | Le nombre d'exemplaires de chaque page, dans l'ordre, de 1 à 20 : `[2,1,1]` double la première page d'un document de 3 pages. Il faut un nombre pour chaque page. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `duplicate_pages`

Vous demandez : « Je veux l'annexe en 3 exemplaires dans un seul fichier. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/annexe.pdf",
  "repeat_count": 3,
  "output_path": "C:/Documents/annexe-x3.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "duplicate_pages",
  "result": {
    "page_count": 6,
    "original_page_count": 2
  },
  "outputs": [
    "C:/Documents/annexe-x3.pdf"
  ],
  "assumptions": [
    "The numbers of copies are totals, with the original included."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"annexe.pdf\" has a title or author."
  ]
}
```

L'annexe a 2 pages, le nouveau fichier en a donc 6. Les exemplaires se suivent en entier : pages 1 et 2, puis 1 et 2, puis 1 et 2.

## À savoir

- Les nombres sont des totaux, pas des ajouts : 3 donne trois exemplaires, pas trois de plus.
- Avec `page_copies`, les copies d'une même page se suivent : page 1, page 1, page 2.
- Le nouveau fichier perd les signets, les pièces jointes et les propriétés. Les signatures ne sont plus valides.
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Comment imprimer deux fois la même page sur une feuille ?

Doublez d'abord la page avec `duplicate_pages`, puis placez 2 pages par feuille avec `tile_pages_on_sheets`. Claude peut enchaîner les deux outils si vous lui donnez le résultat voulu.

### Comment dupliquer une seule page d'un PDF ?

Indiquez quelle page doubler. Claude remplit un nombre pour chaque page : dans un document de 4 pages, `[1,1,2,1]` double la troisième et garde les autres une fois.

## Outils proches

- [Mettre 2, 4, 6 ou 9 pages par feuille dans un PDF](tile-pages-on-sheets-plusieurs-pages-par-feuille.md) : `tile_pages_on_sheets`
- [Insérer une page blanche et recomposer un PDF page par page](arrange-pages-composer-inserer-page-blanche.md) : `arrange_pages`
- [Fusionner des PDF en un seul fichier dans Claude Code](merge-pdfs-fusionner-plusieurs-fichiers.md) : `merge_pdfs`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
