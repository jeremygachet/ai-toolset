---
title: "Fusionner des PDF en un seul fichier dans Claude Code"
description: "Réunissez plusieurs PDF dans un nouveau fichier, dans l'ordre voulu et avec une sélection de pages pour chacun. Les fichiers restent sur votre ordinateur."
lang: fr
---

[English](../../tools/merge-pdfs-combine-files-select-pages.md)

# Fusionner des PDF en un seul fichier dans Claude Code

`merge_pdfs` réunit au moins deux PDF dans un nouveau fichier, dans l'ordre où vous les donnez. Vous pouvez garder toutes les pages ou en choisir pour chaque fichier. Par exemple, un contrat de 6 pages et une annexe de 2 pages donnent un PDF de 8 pages. Les fichiers de départ ne changent pas.

Outil `merge_pdfs` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `merge_pdfs` ?

- Envoyer un contrat et ses annexes dans un seul fichier.
- Rassembler les factures du mois pour la comptabilité.
- Composer un dossier avec quelques pages de plusieurs documents.

## Comment lancer `merge_pdfs` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset fusionne contrat.pdf et annexe.pdf de C:/Documents dans C:/Documents/tout.pdf
/toolset réunis les pages 1 à 3 de C:/Documents/contrat.pdf et tout C:/Documents/annexe.pdf dans C:/Documents/extrait-complet.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset merge_pdfs C:/Documents/contrat.pdf C:/Documents/annexe.pdf C:/Documents/tout.pdf
```

## Quels paramètres donner à `merge_pdfs` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `paths` | liste : texte | Oui | Les chemins complets des PDF, dans l'ordre voulu. Il en faut au moins deux. |
| `page_ranges` | liste : texte | Non | Les pages à prendre dans chaque fichier, avec une valeur par fichier : `"1-3,5"`, `"last-1"` pour l'ordre inverse, `"all"`, `"odd"` (impaires) ou `"even"` (paires). Par défaut : toutes les pages. |
| `output_path` | texte | Oui | Le chemin complet du nouveau PDF. Le nom finit par `.pdf`, et un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `merge_pdfs`

Vous demandez : « Réunis le contrat et son annexe dans un seul PDF. »

Paramètres envoyés :

```json
{
  "paths": [
    "C:/Documents/contrat.pdf",
    "C:/Documents/annexe.pdf"
  ],
  "output_path": "C:/Documents/contrat-complet.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "merge_pdfs",
  "result": {
    "page_count": 8,
    "pages_from_each_file": [
      6,
      2
    ]
  },
  "outputs": [
    "C:/Documents/contrat-complet.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"contrat.pdf\" has a title or author. \"annexe.pdf\" has a title or author."
  ]
}
```

Le nouveau fichier a 8 pages : les 6 pages du contrat, puis les 2 pages de l'annexe. L'avertissement rappelle que le titre et l'auteur des fichiers de départ ne sont pas repris.

## À savoir

- Le nouveau fichier perd les signets, les pièces jointes, les liens entre les pages et les propriétés comme le titre et l'auteur.
- Les champs de formulaire gardent leur aspect, mais ne peuvent plus être remplis. Les signatures électroniques ne sont plus valides.
- Un PDF chiffré est refusé, même s'il s'ouvre sans mot de passe. L'outil nomme le fichier en cause.

## Questions fréquentes

### Comment fusionner seulement certaines pages de plusieurs PDF ?

Donnez les pages voulues pour chaque fichier, par exemple « pages 1 à 3 du premier et tout le second ». L'outil attend alors une sélection par fichier, avec `all` pour un fichier entier.

### Quelle taille de PDF peut-on fusionner ?

Chaque fichier lu peut faire jusqu'à 100 Mio, soit 104 857 600 octets. Un fichier plus lourd est refusé. Le calcul s'arrête aussi s'il dépasse 60 secondes.

### Les formats de page différents posent-ils problème ?

Non, chaque page garde son propre format : une page A4 et une page Letter peuvent se suivre. Pour les mettre au même format, lancez ensuite `resize_pages` sur le résultat.

## Outils proches

- [Diviser un PDF en plusieurs fichiers, par page ou par plage](split-pdf-couper-fichier-plusieurs.md) : `split_pdf`
- [Scan recto verso : alterner les pages de deux PDF](interleave-pdfs-alterner-recto-verso-scanne.md) : `interleave_pdfs`
- [Convertir un PDF en A4, A5, A3 ou Letter](resize-pages-convertir-format-a4-letter.md) : `resize_pages`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
