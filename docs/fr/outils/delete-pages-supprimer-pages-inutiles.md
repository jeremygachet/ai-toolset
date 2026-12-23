---
title: "Supprimer des pages d'un PDF sans toucher à l'original"
description: "Retirez une ou plusieurs pages d'un PDF et enregistrez le reste dans un nouveau fichier. L'original est conservé, et vous voyez la liste des pages supprimées."
lang: fr
---

[English](../../tools/delete-pages-remove-unwanted-keep-original.md)

# Supprimer des pages d'un PDF sans toucher à l'original

`delete_pages` crée une copie d'un PDF sans les pages que vous désignez. Par exemple, retirer les pages 5 et 6 d'un contrat de 6 pages donne un nouveau fichier de 4 pages. Le document d'origine n'est pas modifié : vous pouvez toujours y revenir.

Outil `delete_pages` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `delete_pages` ?

- Retirer les pages blanches d'un document numérisé, quand vous connaissez leurs numéros.
- Enlever une page de garde ou des conditions générales avant un envoi.
- Alléger un support de réunion en gardant l'essentiel.

## Comment lancer `delete_pages` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset enlève les pages 5 et 6 de C:/Documents/contrat.pdf dans C:/Documents/court.pdf
/toolset supprime la dernière page de C:/Documents/annexe.pdf et enregistre le résultat dans C:/Documents/annexe-a.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset delete_pages C:/Documents/contrat.pdf 5-6 C:/Documents/court.pdf
```

## Quels paramètres donner à `delete_pages` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ. |
| `pages` | texte | Oui | Les pages à retirer : `"1-3,5,8-last"`, `odd` (impaires) ou `even` (paires). Chaque page est nommée une seule fois. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `delete_pages`

Vous demandez : « Enlève les pages 5 et 6 du contrat. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "pages": "5-6",
  "output_path": "C:/Documents/contrat-court.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "delete_pages",
  "result": {
    "page_count": 4,
    "deleted_pages": "5-6"
  },
  "outputs": [
    "C:/Documents/contrat-court.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

Il reste 4 pages dans le nouveau fichier. Le contrat d'origine garde ses 6 pages.

## À savoir

- Les numéros sont toujours ceux du document de départ, même si vous retirez plusieurs pages d'un coup.
- L'outil refuse de supprimer toutes les pages, ou une page nommée deux fois, comme dans `1-3,2`.
- Il ne repère pas les pages blanches : c'est vous qui donnez leurs numéros.
- La copie perd les signets, les pièces jointes et les propriétés. Les signatures ne sont plus valides.
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Comment supprimer une page d'un PDF sans logiciel d'édition ?

Donnez à Claude le chemin du fichier et le numéro de la page après `/toolset`. Un nouveau PDF est créé sans cette page, à l'endroit que vous indiquez.

### Vaut-il mieux supprimer ou extraire des pages ?

Choisissez la liste la plus courte. Pour enlever 2 pages sur 50, utilisez `delete_pages`. Pour garder 2 pages sur 50, utilisez `extract_pages`.

## Outils proches

- [Extraire des pages d'un PDF dans un nouveau fichier](extract-pages-extraire-pages-choisies.md) : `extract_pages`
- [Insérer une page blanche et recomposer un PDF page par page](arrange-pages-composer-inserer-page-blanche.md) : `arrange_pages`
- [Connaître le nombre de pages et le format d'un PDF](page-sizes-nombre-pages-dimensions.md) : `page_sizes`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
