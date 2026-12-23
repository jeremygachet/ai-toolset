---
title: "Calculer l'effet de l'inflation sur un prix et une somme"
description: "Estime un prix futur et la perte de pouvoir d'achat d'une somme avec un taux d'inflation annuel que vous choisissez. Exemple : 1 000 €, 3 %, 10 ans."
lang: fr
---

[English](../../tools/inflation-purchasing-power-future-price.md)

# Calculer l'effet de l'inflation sur un prix et une somme

`inflation` calcule deux choses à partir d'un taux annuel supposé : ce que coûteront plus tard les mêmes achats, et ce que vaudra une somme gardée sans intérêts. Par exemple, avec 3 % d'inflation pendant 10 ans, ce qui coûte 1 000 € coûtera 1 343,92 €, et 1 000 € gardés achèteront l'équivalent de 744,09 € d'aujourd'hui.

Outil `inflation` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `inflation` ?

- Prévoir le coût d'un achat ou d'un contrat dans plusieurs années.
- Montrer ce que perd une somme laissée sans intérêts.
- Ajouter une hypothèse de hausse des prix à un budget sur plusieurs années.

## Comment lancer `inflation` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset que coûtera dans 10 ans un achat de 1 000 € avec 3 % d'inflation ?
/toolset que vaudront 1 000 € dans 20 ans avec 2 % d'inflation par an ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset inflation 1000 3 10
```

## Quels paramètres donner à `inflation` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `amount` | nombre | Oui | Le prix ou la somme d'aujourd'hui. |
| `annual_inflation_percent` | nombre | Oui | Le taux d'inflation supposé par an : 3 veut dire 3 %. De -50 à 200 ; une valeur négative est une baisse des prix. |
| `years` | nombre | Oui | Le nombre d'années, 150 au plus. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `inflation`

Vous demandez : « Avec 2 % d'inflation par an, que deviennent 1 000 € en 20 ans ? »

Paramètres envoyés :

```json
{
  "amount": 1000,
  "annual_inflation_percent": 2,
  "years": 20
}
```

Réponse de l'outil :

```json
{
  "operation": "inflation",
  "result": {
    "future_cost": 1485.95,
    "purchasing_power": 672.97,
    "cumulative_inflation_percent": 48.59
  },
  "assumptions": [
    "future_cost is what the same goods cost at the end; purchasing_power is what the amount is then worth in today's money. The rate is the same every year."
  ]
}
```

Un panier à 1 000 € coûtera 1 485,95 €. Une somme de 1 000 € gardée telle quelle n'achètera plus que l'équivalent de 672,97 € d'aujourd'hui.

## À savoir

- Le taux est une hypothèse que vous indiquez : l'outil ne contient aucune statistique officielle et ne prévoit pas l'inflation.
- Le taux est le même chaque année. Pour comparer deux années passées, utilisez les indices de l'Insee.

## Questions fréquentes

### Pourquoi 3 % d'inflation pendant 10 ans font-ils plus de 30 % ?

Parce que chaque hausse s'applique à un prix déjà augmenté. Au bout de 10 ans, la hausse cumulée est de 34,39 %.

### Quelle différence entre le prix futur et le pouvoir d'achat ?

Le prix futur part d'un achat et dit combien il coûtera. Le pouvoir d'achat part d'une somme et dit ce qu'elle permettra encore d'acheter. Avec 2 % pendant 10 ans, un achat de 100 € coûte 121,90 €, et 100 € gardés valent 82,03 € d'aujourd'hui.

## Outils proches

- [Calculer des intérêts composés, avec ou sans versement mensuel](compound-interest-calculer-interets-composes-epargne.md) : `compound_interest`
- [Calculer un taux de croissance annuel moyen (TCAM)](cagr-taux-croissance-annuel-moyen-tcam.md) : `cagr`
- [Calculer un taux d'évolution : hausse ou baisse en pourcentage](percentage-change-taux-evolution-hausse-baisse.md) : `percentage_change`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
