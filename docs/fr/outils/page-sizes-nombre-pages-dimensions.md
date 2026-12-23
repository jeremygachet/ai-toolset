---
title: "Connaître le nombre de pages et le format d'un PDF"
description: "Trouvez le nombre de pages d'un PDF, leur format (A4, Letter…), leur orientation et leurs dimensions en mm, même quand le document mélange plusieurs formats."
lang: fr
---

[English](../../tools/page-sizes-pdf-count-format-orientation.md)

# Connaître le nombre de pages et le format d'un PDF

`page_sizes` donne le nombre de pages d'un PDF et leurs dimensions en millimètres et en points, avec le nom du format quand il est courant. Les pages de même taille sont regroupées. Dans un rapport de 4 pages, il montre par exemple que la page 3 est en A4 paysage et les autres en portrait.

Outil `page_sizes` de [Toolset](../toolset.md), famille [Lire un PDF](../toolset.md#lire-un-pdf). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `page_sizes` ?

- Vérifier le format d'un document avant de l'envoyer à un imprimeur.
- Repérer la page Letter ou paysage qui gêne l'impression d'un dossier.
- Compter les pages d'un PDF sans l'ouvrir.

## Comment lancer `page_sizes` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset combien de pages et quel format pour C:/Documents/rapport.pdf ?
/toolset quelle est la taille de la page 1 de C:/Documents/lettre-us.pdf ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset page_sizes C:/Documents/rapport.pdf
```

## Quels paramètres donner à `page_sizes` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `path` | texte | Oui | Le chemin complet du PDF. |
| `pages` | texte | Non | Les pages à mesurer : `"1-3,5,8-last"`, `odd` (impaires) ou `even` (paires). Par défaut : toutes les pages. Le nombre total de pages est toujours donné. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `page_sizes`

Vous demandez : « Toutes les pages de ce rapport ont-elles le même format ? »

Paramètres envoyés :

```json
{
  "path": "C:/Documents/rapport.pdf"
}
```

Réponse de l'outil :

```json
{
  "operation": "page_sizes",
  "result": {
    "page_count": 4,
    "sizes": [
      {
        "pages": "1-2,4",
        "format": "A4",
        "orientation": "portrait",
        "width_mm": 210,
        "height_mm": 297,
        "width_pt": 595.28,
        "height_pt": 841.89,
        "rotation": 0
      },
      {
        "pages": "3",
        "format": "A4",
        "orientation": "landscape",
        "width_mm": 297,
        "height_mm": 210,
        "width_pt": 841.89,
        "height_pt": 595.28,
        "rotation": 0
      }
    ]
  },
  "assumptions": [
    "Sizes are those of the page as readers show it, turned and cropped. Names such as A4 allow a difference of 6 pt (2 mm)."
  ]
}
```

Les 4 pages sont au format A4, mais la page 3 est en paysage (`landscape`) et les autres en portrait.

## À savoir

- Les dimensions sont celles de la page affichée, après rotation et rognage. Si une page est rognée, `before_crop` donne aussi sa taille d'origine.
- Un nom comme A4 accepte un écart de 2 mm. `other` veut dire que le format n'a pas de nom connu de l'outil.
- `rotation` est l'angle enregistré dans la page, en degrés.

## Questions fréquentes

### Comment savoir si un PDF est au format A4 ?

Regardez `format` : il vaut `A4` pour une page de 210 × 297 mm. Si ce n'est pas le cas, `resize_pages` peut mettre le document en A4.

### Pourquoi les tailles de page d'un PDF sont-elles en points ?

Le point est l'unité habituelle du format PDF : il vaut 1/72 de pouce, soit environ 0,35 mm. Une page A4 mesure environ 595 × 842 points. L'outil donne les deux unités.

## Outils proches

- [Convertir un PDF en A4, A5, A3 ou Letter](resize-pages-convertir-format-a4-letter.md) : `resize_pages`
- [Faire pivoter un PDF et enregistrer la rotation](rotate-pages-tourner-page-droite-gauche.md) : `rotate_pages`
- [Lire les métadonnées d'un PDF : auteur, dates, polices, poids](inspect-all-metadonnees-proprietes-completes.md) : `inspect_all`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
