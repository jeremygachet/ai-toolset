---
title: "Trouver le format d'une image (16:9, 4:3) et la redimensionner"
description: "Calculez le rapport largeur sur hauteur d'une image, d'une vidéo ou d'un écran, puis la dimension qui manque pour changer de taille sans déformer."
lang: fr
---

[English](../../tools/aspect-ratio-image-screen-format-resize.md)

# Trouver le format d'une image (16:9, 4:3) et la redimensionner

`aspect_ratio` trouve le format d'une image, d'une vidéo ou d'un écran à partir de sa largeur et de sa hauteur. Par exemple, 1920 × 1080 est au format 16:9. Si vous donnez une nouvelle largeur, l'outil calcule la hauteur qui garde les proportions : pour 1280 pixels de large, c'est 720 pixels.

Outil `aspect_ratio` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `aspect_ratio` ?

- Préparer une image pour un site ou une présentation sans la déformer.
- Vérifier qu'une vidéo est bien en 16:9 ou en 9:16 avant de la publier.
- Écrire une règle de mise en page qui garde la place d'une image.

## Comment lancer `aspect_ratio` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quel est le format d'une image de 4000 x 3000 ?
/toolset redimensionne 1920 x 1080 pour une largeur de 1280, quelle hauteur ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset aspect_ratio 1920 1080 1280
```

## Quels paramètres donner à `aspect_ratio` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `width` | nombre | Oui | La largeur de départ, en pixels ou dans une autre unité. |
| `height` | nombre | Oui | La hauteur de départ, dans la même unité que la largeur. |
| `target_width` | nombre | Non | La nouvelle largeur voulue. L'outil calcule la hauteur. Ne la donnez pas en même temps que `target_height`. |
| `target_height` | nombre | Non | La nouvelle hauteur voulue. L'outil calcule la largeur. Ne la donnez pas en même temps que `target_width`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `aspect_ratio`

Vous demandez : « Ma photo fait 4000 × 3000 pixels, quelle hauteur pour une largeur de 1200 ? »

Paramètres envoyés :

```json
{
  "width": 4000,
  "height": 3000,
  "target_width": 1200
}
```

Réponse de l'outil :

```json
{
  "operation": "aspect_ratio",
  "result": {
    "ratio": "4:3",
    "decimal_ratio": 1.33333333333333,
    "common_format": "4:3 Classic",
    "orientation": "landscape",
    "scaled_width": 1200,
    "scaled_height": 900
  }
}
```

La photo est au format 4:3, en mode paysage. Avec 1200 pixels de large, elle doit avoir 900 pixels de haut.

## À savoir

- L'outil fait le calcul, il ne modifie pas le fichier de l'image.
- La nouvelle taille n'est pas arrondie au pixel. L'outil le signale quand elle a des décimales.
- Les dimensions de départ ont au plus 3 décimales.

## Questions fréquentes

### Quelle hauteur pour une image 16:9 de 1080 pixels de large ?

607,5 pixels, donc 607 ou 608 une fois arrondis. Pour une vidéo verticale en 9:16, 1080 pixels de large donnent 1920 pixels de haut.

### Un écran de 1366 × 768 est-il en 16:9 ?

Presque. Son rapport exact est 683:384, soit environ 1,779, alors que 16:9 vaut environ 1,778. L'outil indique donc « 16:9 Widescreen (approximate) ».

## Outils proches

- [Calculer la densité de pixels (PPI) d'un écran](screen-ppi-calculer-densite-pixels-ecran.md) : `screen_ppi`
- [Calculer la taille d'impression d'une image en pixels](image-print-size-taille-impression-image.md) : `image_print_size`
- [Faire une règle de trois : trouver la valeur qui manque](solve-proportion-regle-de-trois.md) : `solve_proportion`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
