---
title: "Calculer des intérêts composés, avec ou sans versement mensuel"
description: "Calcule le capital final d'une épargne à intérêts composés : capitalisation annuelle, mensuelle ou quotidienne, versements de fin de mois et tableau par année."
lang: fr
---

[English](../../tools/compound-interest-savings-growth-monthly-deposits.md)

# Calculer des intérêts composés, avec ou sans versement mensuel

`compound_interest` calcule ce que devient un capital quand les intérêts produisent eux-mêmes des intérêts. Par exemple, 1 000 € à 5 % par an donnent 1 628,89 € après 10 ans, dont 628,89 € d'intérêts. Vous pouvez ajouter un versement à la fin de chaque mois et choisir à quel rythme les intérêts s'ajoutent.

Outil `compound_interest` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `compound_interest` ?

- Projeter la valeur d'une épargne à taux fixe dans plusieurs années.
- Comparer une capitalisation annuelle et une capitalisation mensuelle au même taux.
- Montrer l'évolution d'un capital année par année dans un support de formation.

## Comment lancer `compound_interest` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset 1 000 € à 5 % par an pendant 10 ans, intérêts ajoutés chaque année
/toolset 5 000 € à 3 % sur 5 ans, intérêts annuels, avec 100 € versés chaque fin de mois
```

Ou appelez cet outil directement par son nom :

```text
/toolset compound_interest 1000 5 10 annually
```

## Quels paramètres donner à `compound_interest` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `principal` | nombre | Oui | Le capital de départ. Il peut être 0 si vous indiquez `monthly_contribution`. |
| `annual_rate_percent` | nombre | Oui | Le taux nominal par an : 5 veut dire 5 %. L'outil accepte de 0 à 200 %. |
| `years` | nombre | Oui | La durée en années, 100 au plus. Elle doit tomber sur un nombre entier de mois : 1.5 fait 18 mois. |
| `compounding` | `annually`, `semi_annually`, `quarterly`, `monthly`, `daily`, `continuous` | Oui | Le rythme d'ajout des intérêts : `annually` chaque année, `semi_annually` chaque semestre, `quarterly` chaque trimestre, `monthly` chaque mois, `daily` chaque jour, `continuous` en continu. |
| `monthly_contribution` | nombre | Non | Un versement à la fin de chaque mois. Pour un versement au début du mois, utilisez `recurring_investment`. |
| `schedule` | `none`, `yearly`, `per_period` | Non | Le tableau d'évolution : `none` sans tableau, `yearly` une ligne par année, `per_period` une ligne par mois. Par défaut : `none`. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `compound_interest`

Vous demandez : « Que deviennent 5 000 € à 3 % par an pendant 5 ans ? Montre chaque année. »

Paramètres envoyés :

```json
{
  "principal": 5000,
  "annual_rate_percent": 3,
  "years": 5,
  "compounding": "annually",
  "schedule": "yearly"
}
```

Réponse de l'outil :

```json
{
  "operation": "compound_interest",
  "result": {
    "final_balance": 5796.37,
    "total_paid_in": 5000,
    "total_interest": 796.37,
    "effective_annual_rate_percent": 3,
    "schedule": {
      "columns": [
        "year",
        "deposit",
        "interest",
        "balance"
      ],
      "rows": [
        [
          1,
          0,
          150,
          5150
        ],
        [
          2,
          0,
          154.5,
          5304.5
        ],
        [
          3,
          0,
          159.14,
          5463.64
        ],
        [
          4,
          0,
          163.91,
          5627.54
        ],
        [
          5,
          0,
          168.83,
          5796.37
        ]
      ]
    }
  },
  "assumptions": [
    "Each amount of the schedule is rounded on its own, so a row can be off by one cent."
  ]
}
```

Le capital atteint 5 796,37 €, dont 796,37 € d'intérêts. Les intérêts passent de 150 € la première année à 168,83 € la cinquième, car ils s'ajoutent au capital.

## À savoir

- Le taux est nominal : avec une capitalisation mensuelle, il est divisé par 12. La réponse donne aussi le taux effectif sur un an.
- Entre deux ajouts d'intérêts, par exemple pour un versement fait en cours d'année, l'argent progresse au taux mensuel équivalent.
- Le taux reste le même pendant toute la durée. Les impôts et les frais ne sont pas comptés.
- C'est un calcul sur vos hypothèses, pas une prévision ni un conseil de placement.

## Questions fréquentes

### Quelle est la formule des intérêts composés ?

Capital final = capital × (1 + taux)^nombre d'années, quand les intérêts s'ajoutent une fois par an. Pour 1 000 € à 5 % sur 10 ans : 1 000 × 1,05^10 = 1 628,89 €.

### La capitalisation mensuelle rapporte-t-elle plus que l'annuelle ?

Oui, un peu, à taux nominal égal. 1 000 € à 5 % pendant 10 ans donnent 1 647,01 € avec des intérêts mensuels, contre 1 628,89 € avec des intérêts annuels. Le taux effectif est alors de 5,116 % par an.

## Outils proches

- [Calculer des intérêts simples : formule, total et par an](simple-interest-calculer-interets-simples.md) : `simple_interest`
- [Calculer la valeur future d'un versement mensuel programmé](recurring-investment-versement-mensuel-programme.md) : `recurring_investment`
- [Règle de 72 : en combien d'années un capital double](doubling-time-regle-de-72-doubler-capital.md) : `doubling_time`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
