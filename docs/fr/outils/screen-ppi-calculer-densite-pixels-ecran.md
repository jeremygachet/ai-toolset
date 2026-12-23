---
title: "Calculer la densité de pixels (PPI) d'un écran"
description: "Calculez le PPI d'un écran à partir de sa définition et de sa diagonale : densité, taille d'un pixel, format et dimensions en centimètres."
lang: fr
---

[English](../../tools/screen-ppi-pixel-density-monitor-diagonal.md)

# Calculer la densité de pixels (PPI) d'un écran

`screen_ppi` calcule la densité de pixels d'un écran, en pixels par pouce (PPI), à partir de sa largeur et de sa hauteur en pixels et de sa diagonale en pouces. Un écran de 24 pouces en 1920 × 1080 a environ 91,8 PPI. L'outil donne aussi ses dimensions en centimètres.

Outil `screen_ppi` de [Toolset](../toolset.md), famille [Unités et écrans](../toolset.md#unités-et-écrans). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `screen_ppi` ?

- Comparer la finesse de deux écrans avant un achat.
- Connaître la largeur réelle d'un écran en centimètres.
- Trouver le format d'image d'une définition, comme 16:9.

## Comment lancer `screen_ppi` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quel est le PPI d'un écran 27 pouces en 2560 x 1440 ?
/toolset quelle largeur fait un écran de 24 pouces en 1920 x 1080 ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset screen_ppi 1920 1080 24
```

## Quels paramètres donner à `screen_ppi` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `width_px` | nombre entier | Oui | La largeur de l'écran en pixels. |
| `height_px` | nombre entier | Oui | La hauteur de l'écran en pixels. |
| `diagonal_inches` | nombre | Oui | La diagonale de l'écran en pouces. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `screen_ppi`

Vous demandez : « Quel est le PPI d'un écran 24 pouces en 1920 × 1080 ? »

Paramètres envoyés :

```json
{
  "width_px": 1920,
  "height_px": 1080,
  "diagonal_inches": 24
}
```

Réponse de l'outil :

```json
{
  "operation": "screen_ppi",
  "result": {
    "ppi": 91.7877987534291,
    "dot_pitch_mm": 0.276725233037044,
    "aspect_ratio": "16:9",
    "megapixels": 2.0736,
    "width_cm": 53.1312447431125,
    "height_cm": 29.8863251680008
  }
}
```

L'écran a environ 91,8 pixels par pouce. Il mesure environ 53,1 cm sur 29,9 cm, au format 16:9.

## À savoir

- Le calcul suppose des pixels carrés.
- La diagonale est celle de l'image, sans le cadre de l'écran.

## Questions fréquentes

### Quelle est la différence entre PPI et DPI ?

Le PPI compte les pixels par pouce d'un écran ou d'une image. Le DPI compte les points par pouce d'une imprimante. Pour préparer une impression, utilisez plutôt `image_print_size`.

### Ma diagonale est en centimètres, que faire ?

Divisez-la par 2,54 pour obtenir des pouces, ou demandez à Claude de le faire avec `convert_unit` avant d'appeler `screen_ppi`.

## Outils proches

- [Calculer la taille d'impression d'une image en pixels](image-print-size-taille-impression-image.md) : `image_print_size`
- [Trouver le format d'une image (16:9, 4:3) et la redimensionner](aspect-ratio-format-image-ecran-redimensionner.md) : `aspect_ratio`
- [Convertir des unités : km, kg, litres, °C, Go dans Claude Code](convert-unit-convertir-unites-mesure.md) : `convert_unit`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
