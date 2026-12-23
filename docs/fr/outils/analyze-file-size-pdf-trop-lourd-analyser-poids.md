---
title: "PDF trop lourd : trouver ce qui prend de la place"
description: "Découvrez ce qui pèse dans un PDF : images, polices, pièces jointes ou contenu des pages, en octets et en pourcentage du fichier, avant de l'alléger."
lang: fr
---

[English](../../tools/analyze-file-size-pdf-too-heavy-what-weighs.md)

# PDF trop lourd : trouver ce qui prend de la place

`analyze_file_size` répartit le poids d'un PDF entre ses images, ses polices, ses pièces jointes, le contenu des pages et la structure du fichier. Chaque part est donnée en octets et en pourcentage. Vous voyez ainsi si un fichier trop lourd pour un e-mail le doit à ses photos ou à autre chose.

Outil `analyze_file_size` de [Toolset](../toolset.md), famille [Lire un PDF](../toolset.md#lire-un-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `analyze_file_size` ?

- Comprendre pourquoi un PDF dépasse la limite d'envoi d'une messagerie.
- Décider s'il faut réduire les images ou retirer une pièce jointe oubliée.
- Comparer le poids des polices et du contenu dans un modèle de document.

## Comment lancer `analyze_file_size` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset qu'est-ce qui prend de la place dans C:/Documents/rapport.pdf ?
/toolset quel pourcentage du poids de C:/Documents/contrat.pdf vient des polices ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset analyze_file_size C:/Documents/rapport.pdf
```

## Quels paramètres donner à `analyze_file_size` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du PDF à analyser. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `analyze_file_size`

Vous demandez : « Pourquoi ce rapport est-il si lourd ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/rapport.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "analyze_file_size",
  "result": {
    "total_file_bytes": 11625,
    "is_approximate": false,
    "categories": [
      {
        "category": "Images",
        "bytes": 7272,
        "percent": 62.6
      },
      {
        "category": "Other Objects",
        "bytes": 1177,
        "percent": 10.1
      },
      {
        "category": "Structure & Pages",
        "bytes": 1101,
        "percent": 9.5
      },
      {
        "category": "Page Content & Streams",
        "bytes": 912,
        "percent": 7.8
      },
      {
        "category": "Header, XRef & Trailer",
        "bytes": 867,
        "percent": 7.5
      },
      {
        "category": "Embedded Files",
        "bytes": 215,
        "percent": 1.8
      },
      {
        "category": "Fonts",
        "bytes": 81,
        "percent": 0.7
      }
    ]
  }
}
```

Les images occupent 62,6 % du fichier : 7 272 octets sur 11 625. La pièce jointe (`Embedded Files`) compte pour 1,8 % seulement.

## À savoir

- L'outil mesure, mais ne compresse pas le fichier.
- Quand `is_approximate` vaut `true`, des objets sont rangés par groupes compressés dans le fichier et mesurés décompressés. Le total des parts peut alors dépasser la taille du fichier, et un avertissement le dit.
- Les images sont comptées ensemble : l'outil ne dit pas laquelle est la plus lourde.

## Questions fréquentes

### Comment réduire la taille d'un PDF ?

Commencez par trouver la part la plus lourde. Si ce sont les images, exportez de nouveau le document avec une résolution plus basse. Si ce sont des pages inutiles, retirez-les avec `delete_pages`. `analyze_file_size` ne modifie pas le fichier.

### Que désigne « Header, XRef & Trailer » dans le résultat ?

C'est la partie technique du PDF : son en-tête, la table qui situe chaque objet et la fin du fichier. Elle pèse beaucoup, en proportion, dans un très petit document.

## Outils proches

- [Voir les polices d'un PDF et si elles sont incorporées](list-fonts-polices-incorporees.md) : `list_fonts`
- [Lister les signets d'un PDF, ses champs et pièces jointes](show-structure-signets-pieces-jointes-balisage.md) : `show_structure`
- [Supprimer des pages d'un PDF sans toucher à l'original](delete-pages-supprimer-pages-inutiles.md) : `delete_pages`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
