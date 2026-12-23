---
title: "Scan recto verso : alterner les pages de deux PDF"
description: "Réunissez les rectos et les versos numérisés dans deux PDF séparés, une page de chaque à tour de rôle, même si les versos sont dans l'ordre inverse."
lang: fr
---

[English](../../tools/interleave-pdfs-scan-double-sided-alternate.md)

# Scan recto verso : alterner les pages de deux PDF

`interleave_pdfs` prend une page de chaque PDF à tour de rôle et les réunit dans un nouveau fichier. Il sert surtout après une numérisation en deux passages, avec un scanner qui ne lit qu'un côté. Trois rectos et trois versos donnent un document de 6 pages dans le bon ordre.

Outil `interleave_pdfs` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `interleave_pdfs` ?

- Reconstituer un document recto verso numérisé côté par côté.
- Remettre en ordre des versos numérisés de la dernière page à la première.
- Placer la traduction de chaque page juste après l'original.

## Comment lancer `interleave_pdfs` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset alterne rectos.pdf et versos.pdf inversé (C:/Documents) dans C:/Documents/r.pdf
/toolset alterne les pages de C:/Documents/contrat.pdf et C:/Documents/contrat-v2.pdf, dans le même ordre, dans C:/Documents/face-a-face.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset interleave_pdfs C:/Documents/rectos.pdf C:/Documents/versos.pdf true C:/Documents/recto-verso.pdf
```

## Quels paramètres donner à `interleave_pdfs` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du PDF dont la page vient en premier, en général les rectos. |
| `path_b` | texte | Oui | Le chemin complet du second PDF, en général les versos. |
| `reverse_b` | `true` ou `false` | Oui | `true` si le second PDF commence par sa dernière page, comme lorsqu'on retourne la pile pour numériser les versos. `false` si les deux fichiers sont dans le même ordre. |
| `output_path` | texte | Oui | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `interleave_pdfs`

Vous demandez : « J'ai scanné les rectos, puis retourné la pile pour les versos. Réunis-les dans le bon ordre. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/rectos.pdf",
  "path_b": "C:/Documents/versos.pdf",
  "reverse_b": true,
  "output_path": "C:/Documents/recto-verso.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "interleave_pdfs",
  "result": {
    "page_count": 6,
    "page_count_a": 3,
    "page_count_b": 3
  },
  "outputs": [
    "C:/Documents/recto-verso.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"rectos.pdf\" has a title or author. \"versos.pdf\" has a title or author."
  ]
}
```

Le premier fichier contient les pages 1, 3 et 5, le second les pages 6, 4 et 2. Le nouveau PDF a 6 pages, de 1 à 6 dans l'ordre.

## À savoir

- L'outil alterne toujours une page de chaque fichier, et seulement deux fichiers à la fois.
- Si un fichier a plus de pages que l'autre, les pages en trop vont à la fin et un avertissement le dit. C'est souvent le signe d'une page sautée par le scanner.
- Le nouveau fichier perd les signets, les pièces jointes et les propriétés. Les signatures ne sont plus valides.

## Questions fréquentes

### Comment scanner en recto verso avec un scanner recto simple ?

Numérisez d'abord tous les rectos, retournez la pile, puis numérisez tous les versos dans un second PDF. `interleave_pdfs` remet ensuite les pages dans l'ordre.

### Comment savoir si les versos sont dans l'ordre inverse ?

Ouvrez le second PDF : si sa première page est le verso de la dernière feuille, il est inversé et `reverse_b` vaut `true`. C'est le cas quand la pile a été retournée d'un bloc.

## Outils proches

- [Fusionner des PDF en un seul fichier dans Claude Code](merge-pdfs-fusionner-plusieurs-fichiers.md) : `merge_pdfs`
- [Changer l'ordre des pages d'un PDF ou l'inverser](reorder-pages-changer-ordre-inverser.md) : `reorder_pages`
- [Faire pivoter un PDF et enregistrer la rotation](rotate-pages-tourner-page-droite-gauche.md) : `rotate_pages`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
