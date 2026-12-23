---
title: "Calculer la valeur future d'un versement mensuel programmé"
description: "Simule un versement fixe au début de chaque mois à un rendement supposé constant : valeur finale, total versé, gain et hausse annuelle possible du versement."
lang: fr
---

[English](../../tools/recurring-investment-fixed-monthly-deposit-future-value.md)

# Calculer la valeur future d'un versement mensuel programmé

`recurring_investment` calcule ce que devient un versement fixe fait au début de chaque mois, avec un rendement supposé constant. Par exemple, 100 € par mois pendant 10 ans à 5 % par an donnent 15 592,93 €, pour 12 000 € versés. L'outil peut aussi augmenter le versement chaque année d'un pourcentage donné.

Outil `recurring_investment` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `recurring_investment` ?

- Estimer le résultat d'un effort d'épargne régulier selon plusieurs hypothèses de taux.
- Comparer un versement fixe et un versement qui augmente chaque année.
- Séparer, dans une projection, ce qui est versé et ce qui vient des gains.

## Comment lancer `recurring_investment` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset 100 € versés chaque début de mois pendant 10 ans à 5 % par an
/toolset 100 € par mois à 5 % sur 10 ans, en augmentant le versement de 2 % par an
```

Ou appelez cet outil directement par son nom :

```text
/toolset recurring_investment 100 5 10
```

## Quels paramètres donner à `recurring_investment` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `monthly_investment` | nombre | Oui | Le montant versé au début de chaque mois. |
| `annual_return_percent` | nombre | Oui | Le rendement supposé par an : 5 veut dire 5 %. L'outil accepte de 0 à 100 %. |
| `years` | nombre | Oui | La durée en années, 60 au plus. Elle doit tomber sur un nombre entier de mois : 1.5 fait 18 mois. |
| `annual_step_up_percent` | nombre | Non | La hausse du versement chaque année, en pourcentage. Par défaut : 0. |
| `schedule` | `none`, `yearly`, `per_period` | Non | Le tableau d'évolution : `none` sans tableau, `yearly` une ligne par année, `per_period` une ligne par mois. Par défaut : `none`. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `recurring_investment`

Vous demandez : « Combien donnent 200 € versés chaque début de mois pendant 15 ans, à 4 % par an ? »

Paramètres envoyés :

```json
{
  "monthly_investment": 200,
  "annual_return_percent": 4,
  "years": 15
}
```

Réponse de l'outil :

```json
{
  "operation": "recurring_investment",
  "result": {
    "final_value": 49382.16,
    "total_invested": 36000,
    "gain": 13382.16,
    "gain_percent": 37.17
  },
  "assumptions": [
    "Deposits are made at the start of each month, and the yearly rate is divided by 12. The return is assumed constant."
  ]
}
```

Vous versez 36 000 € en tout et la valeur finale est de 49 382,16 €. Le gain de 13 382,16 € suppose 4 % chaque année, sans baisse.

## À savoir

- Le rendement est une hypothèse que vous choisissez. Un placement réel varie et peut perdre de la valeur.
- Le taux annuel est divisé par 12. Les frais, les impôts et l'inflation ne sont pas comptés.
- L'outil ne prend pas de capital de départ : dans ce cas, utilisez `compound_interest`.
- Le résultat n'est ni une promesse ni un conseil d'investissement.

## Questions fréquentes

### Verser en début ou en fin de mois change-t-il beaucoup le résultat ?

Non, l'écart est faible. Pour 100 € par mois à 5 % pendant 10 ans, un versement en début de mois donne 15 592,93 € et un versement en fin de mois 15 528,23 €, soit 64,70 € de différence.

### Que donne un versement qui augmente chaque année ?

Il augmente le total versé et la valeur finale. Avec 100 € par mois au départ et 2 % de plus chaque année, à 5 % pendant 10 ans, vous versez 13 139,67 € et vous obtenez 16 935,53 €. Le dernier versement est de 119,51 €.

## Outils proches

- [Combien épargner par mois pour atteindre une somme ?](savings-goal-combien-epargner-par-mois.md) : `savings_goal`
- [Calculer des intérêts composés, avec ou sans versement mensuel](compound-interest-calculer-interets-composes-epargne.md) : `compound_interest`
- [Calculer l'effet de l'inflation sur un prix et une somme](inflation-pouvoir-achat-prix-futur.md) : `inflation`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
