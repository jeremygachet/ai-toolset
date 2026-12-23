---
title: "Convertir des unités : km, kg, litres, °C, Go dans Claude Code"
description: "Convertissez longueurs, poids, volumes, surfaces, vitesses, températures et octets avec un calcul exact, en local, directement dans Claude Code."
lang: fr
---

[English](../../tools/convert-unit-length-weight-temperature-bytes.md)

# Convertir des unités : km, kg, litres, °C, Go dans Claude Code

`convert_unit` convertit une valeur d'une unité à une autre : longueur, poids, volume, surface, vitesse, température ou taille de fichier. Le calcul est fait par un programme sur votre ordinateur, pas estimé par le modèle. Par exemple, 1 mile donne 1,609344 km.

Outil `convert_unit` de [Toolset](../toolset.md), famille [Unités et écrans](../toolset.md#unités-et-écrans). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `convert_unit` ?

- Passer des mesures américaines ou britanniques au système métrique : miles, livres, gallons, pouces.
- Convertir une température entre Celsius, Fahrenheit et kelvin.
- Comparer des tailles de fichiers en Mo, Go, MiB ou GiB sans confondre puissances de 1 000 et de 1 024.

## Comment lancer `convert_unit` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset convertis 26,2 miles en kilomètres
/toolset 350 °F, ça fait combien en Celsius ?
/toolset combien de Mo dans 1 GiB ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset convert_unit length 1 mi km
```

## Quels paramètres donner à `convert_unit` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `category` | `length`, `weight`, `volume`, `area`, `speed`, `temperature`, `bytes` | Oui | Le type de mesure : longueur, poids, volume, surface, vitesse, température ou octets. |
| `value` | nombre | Oui | La valeur à convertir. |
| `from_unit` | texte | Oui | L'unité de départ, par exemple `km`, `mi`, `kg`, `lb`, `l`, `gal_us`, `C`, `F`, `MB` ou `MiB`. |
| `to_unit` | texte | Oui | L'unité d'arrivée, dans la même catégorie. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `convert_unit`

Vous demandez : « 1 mile, ça fait combien de kilomètres ? »

Paramètres envoyés :

```json
{
  "category": "length",
  "value": 1,
  "from_unit": "mi",
  "to_unit": "km"
}
```

Réponse de l'outil :

```json
{
  "operation": "convert_unit",
  "result": {
    "value": 1.609344,
    "unit": "km"
  }
}
```

Un mile vaut exactement 1,609344 kilomètre.

## À savoir

- `KB`, `MB` et `GB` sont des puissances de 1 000 ; `KiB`, `MiB` et `GiB` sont des puissances de 1 024.
- Les gallons, pintes et onces liquides américains portent `_us` dans leur nom. Le gallon britannique s'écrit `gal_imp`.
- Pour une température, l'outil convertit un niveau, pas un écart entre deux températures.

## Questions fréquentes

### Quelle est la différence entre un Go et un GiB ?

Un Go (`GB`) vaut 1 000 000 000 octets. Un GiB vaut 1 073 741 824 octets, soit environ 7,4 % de plus. `convert_unit` distingue les deux et le rappelle dans sa réponse.

### Que se passe-t-il si je donne une unité inconnue ?

L'outil refuse le calcul et donne la liste des unités de la catégorie. Il ne remplace jamais une unité par une autre sans le dire.

## Outils proches

- [Convertir un nombre en binaire, décimal ou hexadécimal](convert-number-base-convertir-binaire-decimal-hexadecimal.md) : `convert_number_base`
- [Calculer le coût en carburant d'un trajet en voiture](fuel-cost-cout-carburant-trajet-voiture.md) : `fuel_cost`
- [Comparer des prix au kilo, au litre ou à l'unité](compare-unit-prices-comparer-prix-kilo-litre.md) : `compare_unit_prices`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
