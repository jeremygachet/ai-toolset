---
title: "Générer des couleurs aléatoires : pastel, vives, sombres"
description: "Obtenez jusqu'à 24 couleurs au hasard avec leurs codes hexadécimal, RGB et HSL. Choisissez un style pastel, vif, sombre ou un dégradé d'une seule teinte."
lang: fr
---

[English](../../tools/random-colors-colour-palette-hex-rgb-hsl.md)

# Générer des couleurs aléatoires : pastel, vives, sombres

`random_colors` tire des couleurs au hasard et donne pour chacune son code hexadécimal, RGB et HSL, comme #ECA7DF, rgb(236, 167, 223) et hsl(311, 65%, 79%). Vous pouvez demander jusqu'à 24 couleurs et choisir un style : pastel, vif, sombre, ou une seule teinte du plus foncé au plus clair.

Outil `random_colors` de [Toolset](../toolset.md), famille [Tirages et identifiants](../toolset.md#tirages-et-identifiants). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `random_colors` ?

- Chercher une idée de palette pour une affiche, un site ou une présentation.
- Donner une couleur à chaque catégorie d'une maquette.
- Obtenir les nuances d'une même teinte, du foncé au clair.

## Comment lancer `random_colors` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset tire 3 couleurs pastel au hasard
/toolset donne-moi 5 nuances d'une même couleur
/toolset propose 4 couleurs sombres
```

Ou appelez cet outil directement par son nom :

```text
/toolset random_colors 3 pastel
```

## Quels paramètres donner à `random_colors` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `count` | nombre entier | Non | Le nombre de couleurs, de 1 à 24. Par défaut : 1. |
| `mode` | `random`, `pastel`, `vibrant`, `dark`, `monochrome` | Non | Le style : `random` (toutes), `pastel` (claires), `vibrant` (vives), `dark` (sombres) ou `monochrome` (une seule teinte, du foncé au clair). Par défaut : `random`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `random_colors`

Vous demandez : « Tire 3 couleurs pastel au hasard »

Paramètres envoyés :

```json
{
  "count": 3,
  "mode": "pastel"
}
```

Réponse de l'outil :

```json
{
  "operation": "random_colors",
  "result": {
    "colors": [
      {
        "hex": "#ECA7DF",
        "rgb": "rgb(236, 167, 223)",
        "hsl": "hsl(311, 65%, 79%)"
      },
      {
        "hex": "#F2F7B6",
        "rgb": "rgb(242, 247, 182)",
        "hsl": "hsl(64, 80%, 84%)"
      },
      {
        "hex": "#D5D3F8",
        "rgb": "rgb(213, 211, 248)",
        "hsl": "hsl(243, 71%, 90%)"
      }
    ]
  }
}
```

Dans cet essai, les couleurs sont un rose, un jaune pâle et un bleu lavande. Un nouvel appel en tire d'autres.

## À savoir

- Les couleurs sont tirées une par une : l'outil ne vérifie pas qu'elles vont bien ensemble ni que le contraste suffit pour lire un texte.
- Vous ne pouvez pas imposer la teinte de départ du mode `monochrome`.

## Questions fréquentes

### Quelle est la différence entre les codes HEX, RGB et HSL ?

Ils décrivent la même couleur de trois façons. HEX et RGB donnent les quantités de rouge, de vert et de bleu. HSL donne la teinte, la saturation et la luminosité, ce qui aide à éclaircir ou à foncer une couleur.

### Qu'est-ce qu'une couleur pastel ?

C'est une couleur claire et douce. Dans cet outil, le mode `pastel` tire une luminosité entre 75 et 90 % et une saturation entre 55 et 85 %, avec n'importe quelle teinte.

## Outils proches

- [Générateur de nombres aléatoires entre deux bornes](random-numbers-tirer-nombres-hasard.md) : `random_numbers`
- [Convertir un nombre en binaire, décimal ou hexadécimal](convert-number-base-convertir-binaire-decimal-hexadecimal.md) : `convert_number_base`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
