---
title: "Vérifier si un PDF est en CMJN ou en RVB"
description: "Trouvez les espaces de couleur d'un PDF, page par page : RVB, CMJN, niveaux de gris ou tons directs. Un contrôle simple avant l'impression."
lang: fr
---

[English](../../tools/list-color-spaces-pdf-colour-mode-cmyk-rgb.md)

# Vérifier si un PDF est en CMJN ou en RVB

`list_color_spaces` indique comment les couleurs d'un PDF sont enregistrées : RVB pour l'écran (`DeviceRGB`), CMJN pour l'impression (`DeviceCMYK`), gris ou tons directs, avec les pages concernées. Dans un rapport, il peut montrer un bandeau en CMJN à la page 1 alors que le texte est en RVB.

Outil `list_color_spaces` de [Toolset](../toolset.md), famille [Lire un PDF](../toolset.md#lire-un-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `list_color_spaces` ?

- Vérifier un fichier avant de l'envoyer à un imprimeur qui demande du CMJN.
- Trouver la page qui contient encore une image en RVB.
- Confirmer qu'un document est entièrement en niveaux de gris.

## Comment lancer `list_color_spaces` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset C:/Documents/rapport.pdf est-il en CMJN ou en RVB ?
/toolset quelles pages de C:/Documents/rapport.pdf contiennent du RVB ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset list_color_spaces C:/Documents/rapport.pdf
```

## Quels paramètres donner à `list_color_spaces` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du PDF. Toutes ses pages sont examinées. |
| `output_path` | texte | Non | Le chemin complet d'un nouveau fichier pour le résultat. Un fichier existant n'est jamais remplacé. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `list_color_spaces`

Vous demandez : « Ce rapport est-il prêt pour une impression en CMJN ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/rapport.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "list_color_spaces",
  "result": {
    "color_space_count": 2
  },
  "assumptions": [
    "What a page draws without choosing a colour is black in DeviceGray, and is not listed. Comments and form fields are not read. \"Page Resource\" means that the page declares the colour space, used or not."
  ],
  "untrusted_content": {
    "color_spaces": [
      {
        "name": "DeviceCMYK",
        "found_in": [
          "Vector Operator"
        ],
        "pages": "1"
      },
      {
        "name": "DeviceRGB",
        "found_in": [
          "Vector Operator",
          "Image XObject"
        ],
        "pages": "1-4"
      }
    ]
  }
}
```

Pas encore : le document mélange deux modes. Le CMJN (`DeviceCMYK`) sert seulement à la page 1, et le RVB (`DeviceRGB`) est présent sur les 4 pages.

## À savoir

- `Page Resource` veut dire que la page déclare un espace de couleur, sans preuve qu'elle l'utilise.
- Ce qu'une page dessine sans choisir de couleur est noir, et n'est pas listé. Les commentaires et les champs de formulaire ne sont pas lus.
- L'outil ne convertit pas les couleurs et ne mesure pas la quantité d'encre.

## Questions fréquentes

### Quelle est la différence entre RVB et CMJN ?

Le RVB mélange des lumières rouge, verte et bleue pour un écran. Le CMJN mélange des encres cyan, magenta, jaune et noire pour l'impression. Certaines couleurs vives du RVB ne peuvent pas être imprimées à l'identique.

### Comment convertir un PDF de RVB en CMJN ?

Ce n'est pas possible avec cet outil, qui fait seulement le contrôle. La conversion se fait dans le logiciel de mise en page, avec le profil de couleur que l'imprimeur demande.

## Outils proches

- [Voir les polices d'un PDF et si elles sont incorporées](list-fonts-polices-incorporees.md) : `list_fonts`
- [Connaître le nombre de pages et le format d'un PDF](page-sizes-nombre-pages-dimensions.md) : `page_sizes`
- [Lire les métadonnées d'un PDF : auteur, dates, polices, poids](inspect-all-metadonnees-proprietes-completes.md) : `inspect_all`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
