---
title: "Calculer le coût en carburant d'un trajet en voiture"
description: "Estime les litres et le budget carburant d'un trajet selon la distance, la consommation aux 100 km et le prix au litre, aller simple ou aller-retour."
lang: fr
---

[English](../../tools/fuel-cost-road-trip-petrol-budget.md)

# Calculer le coût en carburant d'un trajet en voiture

`fuel_cost` calcule le carburant nécessaire pour un trajet et son coût. Par exemple, 100 km avec une voiture qui consomme 6 litres aux 100 km et un carburant à 1,80 € le litre coûtent 10,80 €. L'outil donne aussi le coût par kilomètre, gère l'aller-retour et accepte les miles et les gallons.

Outil `fuel_cost` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `fuel_cost` ?

- Préparer le budget d'un voyage ou d'un déplacement professionnel.
- Répartir le carburant d'un covoiturage.
- Prévoir le coût d'un trajet à l'étranger, en miles et en gallons.

## Comment lancer `fuel_cost` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset carburant pour 465 km, 6,5 l aux 100 km, 1,75 € le litre, aller simple
/toolset coût aller-retour de 465 km à 6,5 l/100 km et 1,75 € le litre
```

Ou appelez cet outil directement par son nom :

```text
/toolset fuel_cost 100 km 6 l_per_100km 1.8 per_liter
```

## Quels paramètres donner à `fuel_cost` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `distance` | nombre | Oui | La distance d'un aller. |
| `distance_unit` | `km`, `mi` | Oui | L'unité de la distance : `km` pour des kilomètres, `mi` pour des miles. |
| `efficiency` | nombre | Oui | La consommation du véhicule, dans l'unité de `efficiency_unit`. |
| `efficiency_unit` | `l_per_100km`, `km_per_l`, `mpg_us`, `mpg_uk` | Oui | L'unité de la consommation : `l_per_100km` litres aux 100 km, `km_per_l` kilomètres par litre, `mpg_us` miles par gallon américain, `mpg_uk` miles par gallon britannique. |
| `fuel_price` | nombre | Oui | Le prix du carburant, dans votre monnaie. |
| `fuel_price_unit` | `per_liter`, `per_gallon_us` | Oui | Ce que couvre ce prix : `per_liter` pour un litre, `per_gallon_us` pour un gallon américain. |
| `round_trip` | `true` ou `false` | Non | `true` pour compter la distance deux fois, aller et retour. Par défaut : `false`. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. Le coût par kilomètre en a toujours au moins 4. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `fuel_cost`

Vous demandez : « Combien coûte l'aller-retour pour une ville à 465 km, avec 6,5 litres aux 100 et 1,75 € le litre ? »

Paramètres envoyés :

```json
{
  "distance": 465,
  "distance_unit": "km",
  "efficiency": 6.5,
  "efficiency_unit": "l_per_100km",
  "fuel_price": 1.75,
  "fuel_price_unit": "per_liter",
  "round_trip": true
}
```

Réponse de l'outil :

```json
{
  "operation": "fuel_cost",
  "result": {
    "total_cost": 105.79,
    "liters": 60.45,
    "total_distance_km": 930,
    "cost_per_km": 0.1138
  },
  "assumptions": [
    "The distance is counted twice, for the way there and back."
  ]
}
```

L'aller-retour fait 930 km. Il faut 60,45 litres, soit 105,79 € de carburant.

## À savoir

- Seul le carburant est compté : ni les péages, ni l'usure, ni l'assurance.
- La consommation est supposée constante. Elle change avec la vitesse, la charge et la circulation.
- L'outil ne calcule pas la distance entre deux villes : indiquez-la.

## Questions fréquentes

### Comment calculer la consommation d'un trajet en litres ?

Multipliez la distance par la consommation aux 100 km, puis divisez par 100. Pour 465 km à 6,5 litres aux 100, cela fait environ 30,2 litres.

### Combien de litres aux 100 km font 30 miles par gallon ?

Environ 7,84 litres aux 100 km avec le gallon américain, et 9,42 avec le gallon britannique. Vérifiez lequel est utilisé, car le gallon britannique est plus grand.

## Outils proches

- [Partager une addition en parts égales entre amis](split-bill-partager-addition-parts-egales.md) : `split_bill`
- [Calculer la consommation et le coût d'un appareil électrique](electricity-cost-consommation-electrique-appareil-kwh.md) : `electricity_cost`
- [Convertir des unités : km, kg, litres, °C, Go dans Claude Code](convert-unit-convertir-unites-mesure.md) : `convert_unit`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
