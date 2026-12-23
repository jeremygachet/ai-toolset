---
title: "Insérer une page blanche et recomposer un PDF page par page"
description: "Recomposez un PDF selon un plan : ordre des pages, rotation de certaines, pages blanches ajoutées, pages répétées ou laissées de côté, en une seule fois."
lang: fr
---

[English](../../tools/arrange-pages-rebuild-insert-blank-rotate.md)

# Insérer une page blanche et recomposer un PDF page par page

`arrange_pages` construit un nouveau PDF en suivant une liste, page après page. Chaque élément est une page de l'original, tournée si vous le demandez, ou une page blanche. Par exemple, « page 1, page blanche, page 2 tournée » transforme une annexe de 2 pages en un document de 3 pages.

Outil `arrange_pages` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `arrange_pages` ?

- Ajouter une page blanche après la couverture, pour que le texte commence sur un recto.
- Changer l'ordre, tourner une page et en retirer une autre en un seul passage.
- Répéter une page de séparation entre deux parties.

## Comment lancer `arrange_pages` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset page blanche après la page 1 de C:/Documents/annexe.pdf, dans C:/Documents/a.pdf
/toolset avec C:/Documents/contrat.pdf, fais C:/Documents/essai.pdf : page 3, page blanche, puis page 1 tournée à droite
```

Ou appelez cet outil directement par son nom :

```text
/toolset arrange_pages C:/Documents/annexe.pdf [1, blanche, 2] C:/Documents/annexe-recto.pdf
```

## Quels paramètres donner à `arrange_pages` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ. |
| `page_plan` | liste : `page` (facultatif) nombre entier ; `rotate` (facultatif) `90`, `180`, `270` ; `blank` (facultatif) `true` ou `false` | Oui | Les pages du nouveau fichier, dans l'ordre. Un élément est soit `page`, le numéro dans l'original, avec `rotate` si besoin, soit `blank` à `true`, seul, pour une page blanche. `rotate` tourne dans le sens des aiguilles d'une montre. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `arrange_pages`

Vous demandez : « Dans l'annexe, ajoute une page blanche après la page 1 et tourne la page 2 vers la droite. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/annexe.pdf",
  "page_plan": [
    {
      "page": 1
    },
    {
      "blank": true
    },
    {
      "page": 2,
      "rotate": 90
    }
  ],
  "output_path": "C:/Documents/annexe-recto.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "arrange_pages",
  "result": {
    "page_count": 3,
    "pages_left_out": "none",
    "pages_used_more_than_once": "none"
  },
  "outputs": [
    "C:/Documents/annexe-recto.pdf"
  ],
  "assumptions": [
    "Blank pages have the size of page 1 of the original."
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"annexe.pdf\" has a title or author."
  ]
}
```

Le nouveau fichier a 3 pages : la page 1, une page blanche et la page 2 tournée d'un quart de tour. Aucune page de l'annexe n'a été oubliée ni répétée.

## À savoir

- Une page blanche prend le format de la page 1 de l'original.
- Les pages absentes du plan ne sont pas reprises. La réponse en donne la liste dans `pages_left_out` : regardez-la avant d'envoyer le fichier.
- Le nouveau fichier perd les signets, les pièces jointes, les liens entre pages et les propriétés. Les formulaires ne peuvent plus être remplis et les signatures ne sont plus valides.
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Comment ajouter une page blanche dans un PDF ?

Indiquez à Claude après quelle page la placer, et quelles pages garder. `arrange_pages` crée un nouveau fichier avec la page blanche au bon endroit.

### Peut-on mélanger les pages de deux PDF différents ?

Pas directement : `arrange_pages` lit un seul fichier. Réunissez d'abord les deux documents avec `merge_pdfs`, puis recomposez le résultat.

## Outils proches

- [Changer l'ordre des pages d'un PDF ou l'inverser](reorder-pages-changer-ordre-inverser.md) : `reorder_pages`
- [Dupliquer une page ou tout un PDF dans le même fichier](duplicate-pages-repeter-document-pages.md) : `duplicate_pages`
- [Fusionner des PDF en un seul fichier dans Claude Code](merge-pdfs-fusionner-plusieurs-fichiers.md) : `merge_pdfs`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
