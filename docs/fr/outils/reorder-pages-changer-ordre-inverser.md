---
title: "Changer l'ordre des pages d'un PDF ou l'inverser"
description: "Déplacez des pages dans un PDF avec un ordre comme 6,1-5, ou inversez tout le document. Aucune page ne peut être oubliée ou doublée par erreur."
lang: fr
---

[English](../../tools/reorder-pages-change-order-reverse.md)

# Changer l'ordre des pages d'un PDF ou l'inverser

`reorder_pages` enregistre un PDF avec ses pages dans un autre ordre. Vous écrivez l'ordre voulu, comme « 6,1-5 » pour placer la sixième page en tête, ou `reverse` pour tout inverser. Chaque page doit être nommée une fois : l'outil refuse un ordre qui en oublie une.

Outil `reorder_pages` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `reorder_pages` ?

- Remettre à l'endroit un document numérisé de la dernière page à la première.
- Passer un résumé ou une page de signatures au début d'un dossier.
- Corriger deux pages interverties avant un envoi.

## Comment lancer `reorder_pages` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset inverse l'ordre des pages de C:/Documents/versos.pdf dans C:/Documents/ordre.pdf
/toolset mets la page 6 de C:/Documents/contrat.pdf en premier et enregistre dans C:/Documents/signatures-devant.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset reorder_pages C:/Documents/contrat.pdf 6,1-5 C:/Documents/signatures-devant.pdf
```

## Quels paramètres donner à `reorder_pages` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ. |
| `order` | texte | Oui | Le nouvel ordre, où chaque page du document apparaît une seule fois : `"5,1-4"`, ou `reverse` pour inverser. Une plage comme `5-3` va à l'envers. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `reorder_pages`

Vous demandez : « Mets la page 6 du contrat en premier. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "order": "6,1-5",
  "output_path": "C:/Documents/signatures-devant.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "reorder_pages",
  "result": {
    "page_count": 6,
    "original_pages": "6,1-5"
  },
  "outputs": [
    "C:/Documents/signatures-devant.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

La page des signatures ouvre le nouveau fichier, suivie des pages 1 à 5. `original_pages` donne l'ancien numéro de chaque page, dans le nouvel ordre.

## À savoir

- L'ordre doit couvrir tout le document. Pour n'en garder qu'une partie, utilisez `extract_pages`, qui accepte aussi un ordre libre.
- Les numéros imprimés sur les pages ne changent pas.
- Le nouveau fichier perd les signets, les pièces jointes, les liens entre pages et les propriétés. Les signatures ne sont plus valides.
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Comment déplacer une page dans un PDF ?

Écrivez le nouvel ordre complet. Pour placer la page 5 après la page 1 dans un document de 6 pages, l'ordre est `1,5,2-4,6`. Claude peut l'écrire à partir de votre phrase.

### Comment inverser un PDF scanné à l'envers ?

Demandez à Claude d'inverser l'ordre des pages : il utilise la valeur `reverse`. Si chaque page a aussi la tête en bas, tournez-les ensuite de 180 degrés avec `rotate_pages`.

## Outils proches

- [Insérer une page blanche et recomposer un PDF page par page](arrange-pages-composer-inserer-page-blanche.md) : `arrange_pages`
- [Faire pivoter un PDF et enregistrer la rotation](rotate-pages-tourner-page-droite-gauche.md) : `rotate_pages`
- [Extraire des pages d'un PDF dans un nouveau fichier](extract-pages-extraire-pages-choisies.md) : `extract_pages`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
