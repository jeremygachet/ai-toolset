---
title: "Calculer des intérêts simples : formule, total et par an"
description: "Calcule des intérêts simples sur un capital, sans intérêts sur les intérêts : montant dû, total et intérêts par an, pour des années ou quelques mois."
lang: fr
---

[English](../../tools/simple-interest-principal-only-earnings-calculator.md)

# Calculer des intérêts simples : formule, total et par an

`simple_interest` calcule des intérêts simples : ils portent toujours sur le capital de départ et ne produisent pas eux-mêmes d'intérêts. Par exemple, 1 000 € à 5 % pendant 3 ans rapportent 150 €, soit 50 € par an, pour un total de 1 150 €. La durée peut être une fraction d'année.

Outil `simple_interest` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `simple_interest` ?

- Calculer les intérêts d'un prêt entre proches remboursé en une fois.
- Estimer des intérêts sur quelques mois ou quelques jours.
- Comparer intérêts simples et intérêts composés dans un cours.

## Comment lancer `simple_interest` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset intérêts simples sur 2 000 € à 4 % pendant 1 an et demi
/toolset combien d'intérêts simples pour 10 000 € à 3 % pendant 3 mois ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset simple_interest 1000 5 3
```

## Quels paramètres donner à `simple_interest` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `principal` | nombre | Oui | Le capital de départ, plus grand que 0. |
| `annual_rate_percent` | nombre | Oui | Le taux par an : 5 veut dire 5 %. L'outil accepte de 0 à 500 %. |
| `years` | nombre | Oui | La durée en années, 100 au plus. Une fraction est permise : 0.5 pour six mois, 0.25 pour trois mois. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `simple_interest`

Vous demandez : « Quels intérêts simples pour 2 000 € prêtés à 4 % pendant 18 mois ? »

Paramètres envoyés :

```json
{
  "principal": 2000,
  "annual_rate_percent": 4,
  "years": 1.5
}
```

Réponse de l'outil :

```json
{
  "operation": "simple_interest",
  "result": {
    "interest": 120,
    "total": 2120,
    "interest_per_year": 80
  }
}
```

Les intérêts sont de 120 € et la somme à rendre est de 2 120 €. Une année complète représente 80 €.

## À savoir

- Le capital est supposé rester entier jusqu'à la fin. Pour un prêt remboursé peu à peu, utilise `loan`.
- Pour une durée en jours, la base de calcul compte : divisez par 365 ou par 360 selon votre contrat.

## Questions fréquentes

### Comment calculer des intérêts simples à la main ?

Multipliez le capital par le taux, puis par la durée en années. Pour 2 000 € à 4 % pendant un an et demi : 2 000 × 0,04 × 1,5 = 120 €.

### Quelle différence entre intérêts simples et composés ?

Les intérêts simples sont les mêmes chaque année, les intérêts composés grandissent. 1 000 € à 5 % pendant 10 ans donnent 1 500 € en intérêts simples et 1 628,89 € en intérêts composés annuels.

### Comment calculer les intérêts sur 90 jours ?

Remplacez la durée par 90/365 d'année. 10 000 € à 3 % pendant 90 jours rapportent 73,97 €. Sur une base de 360 jours, 90 jours font un quart d'année et rapportent 75 €.

## Outils proches

- [Calculer des intérêts composés, avec ou sans versement mensuel](compound-interest-calculer-interets-composes-epargne.md) : `compound_interest`
- [Calculer la mensualité d'un prêt et son tableau d'amortissement](loan-mensualite-pret-tableau-amortissement.md) : `loan`
- [Calculer le nombre de jours entre deux dates](date-difference-nombre-jours-entre-dates.md) : `date_difference`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
