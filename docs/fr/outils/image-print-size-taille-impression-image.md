---
title: "Calculer la taille d'impression d'une image en pixels"
description: "Trouvez la taille maximale d'impression d'une image selon sa définition en pixels et la résolution voulue (300 DPI, 150 DPI) en pouces et en centimètres."
lang: fr
---

[English](../../tools/image-print-size-photo-dpi-resolution-inches-cm.md)

# Calculer la taille d'impression d'une image en pixels

`image_print_size` calcule la taille d'impression d'une image à partir de ses dimensions en pixels et de la résolution voulue en points par pouce. Une image de 3000 × 2400 pixels imprimée à 300 DPI mesure 10 × 8 pouces, soit 25,4 × 20,32 cm.

Outil `image_print_size` de [Toolset](../toolset.md), famille [Unités et écrans](../toolset.md#unités-et-écrans). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `image_print_size` ?

- Savoir si une photo est assez grande pour une affiche ou une brochure.
- Choisir une résolution d'impression selon le format voulu.
- Connaître le format et le nombre de mégapixels d'une image.

## Comment lancer `image_print_size` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quelle taille pour imprimer une image de 3000 x 2400 à 300 DPI ?
/toolset une photo de 4000 x 3000 pixels, ça donne quelle taille à 150 DPI ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset image_print_size 3000 2400 300
```

## Quels paramètres donner à `image_print_size` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `width_px` | nombre entier | Oui | La largeur de l'image en pixels. |
| `height_px` | nombre entier | Oui | La hauteur de l'image en pixels. |
| `target_dpi` | nombre | Oui | La résolution d'impression voulue, en points par pouce. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `image_print_size`

Vous demandez : « Quelle taille pour imprimer une image de 3000 × 2400 à 300 DPI ? »

Paramètres envoyés :

```json
{
  "width_px": 3000,
  "height_px": 2400,
  "target_dpi": 300
}
```

Réponse de l'outil :

```json
{
  "operation": "image_print_size",
  "result": {
    "width_in": 10,
    "height_in": 8,
    "width_cm": 25.4,
    "height_cm": 20.32,
    "megapixels": 7.2,
    "aspect_ratio": "5:4",
    "orientation": "landscape"
  }
}
```

L'image peut être imprimée en 25,4 × 20,32 cm à 300 DPI.

## À savoir

- L'outil fait un calcul à partir des dimensions : il n'ouvre pas l'image et ne juge pas sa netteté.

## Questions fréquentes

### Quelle résolution choisir pour imprimer ?

300 DPI est une valeur courante pour un document lu de près. Une affiche vue de loin supporte une valeur plus basse. Demandez à votre imprimeur la valeur qu'il attend.

### Une image de 3000 × 2000 pixels suffit-elle pour un A4 ?

À 300 DPI, elle mesure 25,4 × 16,9 cm, un peu moins qu'un A4 (29,7 × 21 cm). À 240 DPI, elle mesure environ 31,8 × 21,2 cm et couvre la page.

## Outils proches

- [Calculer la densité de pixels (PPI) d'un écran](screen-ppi-calculer-densite-pixels-ecran.md) : `screen_ppi`
- [Trouver le format d'une image (16:9, 4:3) et la redimensionner](aspect-ratio-format-image-ecran-redimensionner.md) : `aspect_ratio`
- [Convertir des unités : km, kg, litres, °C, Go dans Claude Code](convert-unit-convertir-unites-mesure.md) : `convert_unit`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
