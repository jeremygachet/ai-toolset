---
title: "Extraire des pages d'un PDF dans un nouveau fichier"
description: "Gardez seulement les pages utiles d'un PDF, comme 3-4, les paires ou les impaires, dans l'ordre que vous donnez. Le document d'origine ne change pas."
lang: fr
---

[English](../../tools/extract-pages-keep-selected-ranges-odd-even.md)

# Extraire des pages d'un PDF dans un nouveau fichier

`extract_pages` copie les pages choisies d'un PDF dans un nouveau fichier. Vous donnez des numéros, des plages, ou les pages paires ou impaires, et l'outil suit votre ordre. Par exemple, « 3-4 » dans un contrat de 6 pages donne un PDF de 2 pages, et le contrat reste intact.

Outil `extract_pages` de [Toolset](../toolset.md), famille [Pages de PDF](../toolset.md#pages-de-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `extract_pages` ?

- Envoyer à un client les deux pages qui le concernent, pas le document entier.
- Récupérer les pages impaires d'un document numérisé en recto verso.
- Sortir une annexe ou un tableau d'un long rapport.

## Comment lancer `extract_pages` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset extrais les pages 3 et 4 de C:/Documents/contrat.pdf dans C:/Documents/prix.pdf
/toolset garde les pages impaires de C:/Documents/contrat.pdf dans C:/Documents/impaires.pdf
```

Ou appelez cet outil directement par son nom :

```text
/toolset extract_pages C:/Documents/contrat.pdf 3-4 C:/Documents/prix.pdf
```

## Quels paramètres donner à `extract_pages` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Non | Le chemin complet du PDF de départ. |
| `pages` | texte | Oui | Les pages à garder : `"1-3,5,8-last"`, `all`, `odd` (impaires) ou `even` (paires). La première page porte le numéro 1. L'ordre et les répétitions sont gardés, et `5-3` va à l'envers. |
| `output_path` | texte | Non | Le chemin complet du nouveau PDF, dont le nom finit par `.pdf`. Un fichier existant n'est jamais remplacé. Seulement avec `path` : avec `paths`, utilisez `output_folder`. |
| `paths` | liste : texte | Non | À la place de `path` et `output_path` : de 2 à 50 chemins complets de fichiers PDF, chacun transformé en son propre nouveau fichier avec les mêmes réglages. Donnez `path` ou `paths`, pas les deux. Un fichier qui échoue n'arrête pas les autres. |
| `output_folder` | texte | Non | Avec `paths` : le chemin complet d'un dossier qui existe déjà. Chaque nouveau fichier porte le nom de son entrée suivi de `suffix`, et ne remplace jamais un fichier. |
| `suffix` | texte | Non | Avec `paths` : le texte ajouté à chaque nom avant `.pdf`. Par défaut : `-out`. Pour `rapport.pdf` et `-p1`, le nouveau fichier est `rapport-p1.pdf`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `extract_pages`

Vous demandez : « Extrais les pages 3 et 4 du contrat. »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/contrat.pdf",
  "pages": "3-4",
  "output_path": "C:/Documents/prix-et-preavis.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "extract_pages",
  "result": {
    "page_count": 2,
    "original_pages": "3-4"
  },
  "outputs": [
    "C:/Documents/prix-et-preavis.pdf"
  ],
  "warnings": [
    "The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid. \"contrat.pdf\" has a title or author."
  ]
}
```

Le nouveau PDF a 2 pages : les pages 3 et 4 du contrat, qui parlent du prix et du préavis.

## À savoir

- Les numéros sont ceux de la position dans le fichier, pas ceux imprimés en bas des pages.
- Le nouveau fichier perd les signets, les pièces jointes, les liens entre pages et les propriétés comme l'auteur.
- Un champ de formulaire garde son aspect, mais n'est plus modifiable. Une signature électronique n'est plus valide.
- Plusieurs fichiers à la fois : donnez `paths` avec `output_folder` et, si vous voulez, `suffix`. Chaque fichier devient un nouveau fichier et a sa propre réponse.

## Questions fréquentes

### Comment extraire une seule page d'un PDF ?

Donnez son numéro, par exemple « extrais la page 5 ». Le mot `last` désigne la dernière page, ce qui évite de compter les pages.

### Que se passe-t-il si je demande une page qui n'existe pas ?

L'outil refuse et rappelle le nombre de pages du document. Il ne crée pas de fichier incomplet.

## Outils proches

- [Supprimer des pages d'un PDF sans toucher à l'original](delete-pages-supprimer-pages-inutiles.md) : `delete_pages`
- [Diviser un PDF en plusieurs fichiers, par page ou par plage](split-pdf-couper-fichier-plusieurs.md) : `split_pdf`
- [Extraire le texte d'un PDF, en entier ou page par page](extract-text-extraire-texte-pages.md) : `extract_text`

## Notes de version

### Toolset 2, 21 décembre 2026

- Nouveaux champs `paths`, `output_folder` et `suffix` : plusieurs fichiers PDF en un seul appel, avec les nouveaux fichiers dans un dossier ou nommés avec un suffixe.
- Plus rapide : le fichier PDF est ouvert une seule fois et passé au moteur.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
