---
title: "Diviser un PDF en plusieurs fichiers, par page ou par plage"
description: "Coupez un PDF en plusieurs fichiers : un par page, un toutes les 2 ou 10 pages, ou selon vos plages comme 1-3 et 4-6. Le fichier d'origine reste intact."
lang: fr
---

[English](../../tools/split-pdf-cut-into-separate-files.md)

# Diviser un PDF en plusieurs fichiers, par page ou par plage

`split_pdf` coupe un PDF en plusieurs nouveaux fichiers : un par page, un toutes les N pages, ou un pour chaque plage que vous donnez. Un contrat de 6 pages coupé toutes les 2 pages donne 3 fichiers, nommés d'après l'original avec un numéro et les pages contenues.

Outil `split_pdf` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `split_pdf` ?

- Séparer un lot de documents numérisés à la suite, quand chacun a le même nombre de pages.
- Isoler chaque chapitre ou chaque article d'un long document.
- Obtenir un fichier par page pour classer des bulletins ou des attestations.

## Comment lancer `split_pdf` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset coupe C:/Documents/contrat.pdf toutes les 2 pages, dans C:/Documents
/toolset sépare C:/Documents/contrat.pdf en deux fichiers, pages 1 à 3 et 4 à 6, dans C:/Documents/dossier
/toolset fais un fichier par page avec C:/Documents/annexe.pdf, dans C:/Documents
```

Ou appelez cet outil directement par son nom :

```text
/toolset split_pdf C:/Documents/contrat.pdf every_n 2 C:/Documents
```

## Quels paramètres donner à `split_pdf` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF à couper. |
| `paths` | liste : texte | Non | À la place de `path` : de 2 à 50 chemins complets de fichiers PDF, chacun découpé avec les mêmes réglages dans le même dossier (`output_path`). Donnez `path` ou `paths`, pas les deux. |
| `split_mode` | `ranges`, `every_n`, `single_pages` | Oui | La façon de couper : `ranges` suit vos plages de pages, `every_n` coupe à intervalle régulier, `single_pages` fait un fichier par page. |
| `page_ranges` | liste : texte | Non | Seulement avec `ranges`, et obligatoire dans ce cas : une plage par nouveau fichier, comme `["1-2","3,5-last"]`. Une virgule reste à l'intérieur du même fichier. |
| `pages_per_file` | nombre entier | Non | Seulement avec `every_n`, et obligatoire dans ce cas : le nombre de pages de chaque fichier. Le dernier peut en avoir moins. |
| `output_path` | texte | Oui | Le chemin complet d'un dossier qui existe déjà. Les nouveaux fichiers y sont créés. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `split_pdf`

Vous demandez : « Coupe le contrat toutes les 2 pages. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "split_mode": "every_n",
  "pages_per_file": 2,
  "output_path": "C:/Documents"
}
```

Réponse de l'outil :

```json
{
  "operation": "split_pdf",
  "result": {
    "file_count": 3,
    "pages_in_each_file": [
      2,
      2,
      2
    ]
  },
  "outputs": [
    "C:/Documents/contrat-01-pages-1-2.pdf",
    "C:/Documents/contrat-02-pages-3-4.pdf",
    "C:/Documents/contrat-03-pages-5-6.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

Le contrat de 6 pages donne 3 fichiers de 2 pages. Leur nom indique les pages qu'ils contiennent.

## À savoir

- L'outil choisit les noms des fichiers. Si l'un d'eux existe déjà dans le dossier, il n'en crée aucun.
- Avec des plages, il signale les pages oubliées et celles qui servent plusieurs fois.
- Les nouveaux fichiers perdent les signets, les pièces jointes et les propriétés. Les formulaires ne peuvent plus être remplis et les signatures ne sont plus valides.
- Avec `paths`, la même découpe est appliquée à chaque fichier, et les nouveaux fichiers vont dans le même dossier. Leurs noms commencent par le nom de chaque fichier d'entrée.

## Questions fréquentes

### Comment séparer un PDF en deux ?

Donnez deux plages, par exemple « pages 1 à 3 et 4 à 6 ». Vous obtenez un fichier pour chaque plage, et l'outil vous avertit si une page n'est dans aucun des deux.

### Peut-on découper un PDF selon sa taille en Mo ?

Non, `split_pdf` compte seulement les pages. Pour savoir ce qui rend un fichier lourd, utilisez `analyze_file_size`, puis choisissez les pages à séparer.

## Outils proches

- [Extraire des pages d'un PDF dans un nouveau fichier](extract-pages-extraire-pages-choisies.md) : `extract_pages`
- [Fusionner des PDF en un seul fichier dans Claude Code](merge-pdfs-fusionner-plusieurs-fichiers.md) : `merge_pdfs`
- [PDF trop lourd : trouver ce qui prend de la place](analyze-file-size-pdf-trop-lourd-analyser-poids.md) : `analyze_file_size`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveau champ `paths` : plusieurs fichiers PDF en un seul appel.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
