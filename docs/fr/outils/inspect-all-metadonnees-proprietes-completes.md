---
title: "Lire les métadonnées d'un PDF : auteur, dates, polices, poids"
description: "Obtenez la fiche complète d'un PDF en un appel : auteur, titre, dates, pages, version, polices, couleurs, poids et liste des pièces jointes."
lang: fr
---

[English](../../tools/inspect-all-pdf-metadata-author-dates.md)

# Lire les métadonnées d'un PDF : auteur, dates, polices, poids

`inspect_all` réunit en une seule réponse les informations d'un PDF, sans donner son texte : titre, auteur, dates, pages, version, polices, couleurs, poids, signets et pièces jointes. Pour une annexe de 2 pages, il montre par exemple que l'auteur est « Exemple SARL » et le format A4.

Outil `inspect_all` de [Toolset](../toolset.md), famille [Lire un PDF](../toolset.md#lire-un-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `inspect_all` ?

- Voir quelles informations un document révèle avant de le publier : auteur, logiciel, dates.
- Faire le premier contrôle d'un fichier reçu.
- Lister les pièces jointes d'un PDF, avec leur nom et leur taille.

## Comment lancer `inspect_all` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset qui est l'auteur de C:/Documents/annexe.pdf, et quand a-t-il été créé ?
/toolset donne-moi la fiche complète de C:/Documents/rapport.pdf avec ses pièces jointes
```

Ou appelez cet outil directement par son nom :

```text
/toolset inspect_all C:/Documents/annexe.pdf
```

## Quels paramètres donner à `inspect_all` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du PDF. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `inspect_all`

Vous demandez : « Que sait-on de ce fichier annexe.pdf ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/annexe.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "inspect_all",
  "result": {
    "page_count": 2,
    "page_sizes": [
      {
        "pages": "1-2",
        "format": "A4",
        "orientation": "portrait",
        "width_mm": 210,
        "height_mm": 297,
        "width_pt": 595.28,
        "height_pt": 841.89,
        "rotation": 0
      }
    ],
    "version": {
      "header_version": "1.7",
      "effective_version": "1.7",
      "is_encrypted": false,
      "has_eof_marker": true,
      "is_linearized": false,
      "has_xref_stream": false,
      "file_size_bytes": 1919
    },
    "created": "2026-12-01T09:00:00.000Z",
    "modified": "2026-12-01T09:00:00.000Z",
    "structure": {
      "page_count": 2,
      "top_level_bookmark_count": 0,
      "lower_bookmark_count": 0,
      "form_field_count": 0,
      "is_tagged": false,
      "has_attached_files": false
    },
    "fonts": {
      "font_count": 1,
      "not_embedded_count": 1
    },
    "color_spaces": {
      "color_space_count": 1
    },
    "file_size": {
      "total_file_bytes": 1919,
      "is_approximate": false,
      "categories": [
        {
          "category": "Other Objects",
          "bytes": 554,
          "percent": 28.9
        },
        {
          "category": "Structure & Pages",
          "bytes": 506,
          "percent": 26.4
        },
        {
          "category": "Header, XRef & Trailer",
          "bytes": 409,
          "percent": 21.3
        },
        {
          "category": "Page Content & Streams",
          "bytes": 369,
          "percent": 19.2
        },
        {
          "category": "Fonts",
          "bytes": 81,
          "percent": 4.2
        }
      ]
    },
    "attached_file_count": 0
  },
  "assumptions": [
    "Sizes are those of the page as readers show it, turned and cropped. Names such as A4 allow a difference of 6 pt (2 mm).",
    "Fonts that only form fields or comments use are not listed.",
    "What a page draws without choosing a colour is black in DeviceGray, and is not listed. Comments and form fields are not read. \"Page Resource\" means that the page declares the colour space, used or not.",
    "Dates are given in UTC."
  ],
  "untrusted_content": {
    "properties": {
      "title": "Annexe",
      "author": "Exemple SARL",
      "creator": "pdf-lib (https://github.com/Hopding/pdf-lib)",
      "producer": "pdf-lib (https://github.com/Hopding/pdf-lib)"
    },
    "fonts": [
      {
        "name": "Helvetica",
        "type": "Type1",
        "embedded": false,
        "subset": false,
        "pages": "1-2"
      }
    ],
    "color_spaces": [
      {
        "name": "DeviceRGB",
        "found_in": [
          "Vector Operator"
        ],
        "pages": "1-2"
      }
    ],
    "bookmarks": [],
    "attached_files": []
  }
}
```

L'annexe a 2 pages A4. Son auteur est Exemple SARL, et elle date du 1er décembre 2026. Elle n'est pas chiffrée, n'a pas de pièce jointe et utilise une police non incorporée.

## À savoir

- Le titre, l'auteur et les dates sont ceux que le fichier déclare. Chacun peut les modifier : ce ne sont pas des preuves.
- Les dates sont en heure universelle (UTC). Il faut ajouter une ou deux heures pour l'heure de Paris.
- Un PDF chiffré est refusé, même s'il s'ouvre sans mot de passe. Pour le savoir, utilisez `show_version`.
- Le contenu des pièces jointes n'est jamais affiché. Au-delà de 20 formats de page différents, la liste est coupée : utilisez alors `page_sizes`.

## Questions fréquentes

### Comment trouver l'auteur d'un PDF ?

Regardez `properties` dans la réponse : le champ `author` y figure si le fichier le contient. Il reprend souvent le nom réglé dans le logiciel de création, qui n'est pas toujours celui de la personne qui a écrit le texte.

### Comment supprimer les métadonnées d'un PDF ?

`inspect_all` les montre, mais ne les efface pas. Une copie faite avec `extract_pages` sur toutes les pages ne reprend ni le titre ni l'auteur, mais elle perd aussi les signets et les pièces jointes. Vérifiez ensuite le résultat avec `inspect_all`.

## Outils proches

- [Lister les signets d'un PDF, ses champs et pièces jointes](show-structure-signets-pieces-jointes-balisage.md) : `show_structure`
- [Connaître la version d'un PDF et savoir s'il est protégé](show-version-version-fichier-protege.md) : `show_version`
- [Connaître le nombre de pages et le format d'un PDF](page-sizes-nombre-pages-dimensions.md) : `page_sizes`

## Notes de version

### Toolset 2, 21 décembre 2026

- Plus rapide : chaque fichier est lu une seule fois.

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
