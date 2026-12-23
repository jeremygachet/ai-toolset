---
title: "Calculer la mensualité d'un prêt et son tableau d'amortissement"
description: "Calcule la mensualité, les intérêts et le coût total d'un prêt à taux fixe, avec un tableau par année ou par échéance et l'effet d'un versement en plus."
lang: fr
---

[English](../../tools/loan-monthly-repayment-amortisation-schedule.md)

# Calculer la mensualité d'un prêt et son tableau d'amortissement

`loan` calcule la mensualité d'un prêt à taux fixe, le total des intérêts et le coût total. Par exemple, 10 000 € empruntés à 5 % sur 60 mois donnent une mensualité de 188,71 € et 1 322,74 € d'intérêts, hors assurance. L'outil peut ajouter le tableau d'amortissement, par année ou par échéance.

Outil `loan` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `loan` ?

- Estimer la mensualité d'un prêt auto, travaux ou personnel avant un rendez-vous.
- Comparer deux durées pour le même montant.
- Mesurer l'effet d'un versement supplémentaire à chaque échéance.

## Comment lancer `loan` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quelle mensualité pour 15 000 € à 4,5 % sur 48 mois ?
/toolset tableau d'amortissement par année pour 15 000 € à 4,5 % sur 48 mois
/toolset 10 000 € à 5 % sur 60 mois avec 50 € de plus par mois
```

Ou appelez cet outil directement par son nom :

```text
/toolset loan 10000 5 60
```

## Quels paramètres donner à `loan` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `principal` | nombre | Oui | Le montant emprunté. |
| `annual_rate_percent` | nombre | Oui | Le taux nominal par an : 5 veut dire 5 %. L'outil accepte de 0 à 200 %. |
| `term_months` | nombre entier | Oui | La durée en mois, de 1 à 1200 : 60 pour 5 ans. |
| `extra_payment_per_period` | nombre | Non | Un montant versé en plus à chaque échéance. Le prêt se termine alors plus tôt. |
| `payment_frequency` | `monthly`, `biweekly`, `weekly` | Non | Le rythme des paiements : `monthly` chaque mois, `biweekly` toutes les deux semaines (durée multiple de 6 mois), `weekly` chaque semaine (durée multiple de 3 mois). Par défaut : `monthly`. |
| `origination_fee` | nombre | Non | Les frais de dossier, en montant. Ils s'ajoutent au coût total, pas au capital emprunté. |
| `schedule` | `none`, `yearly`, `per_period` | Non | Le tableau d'amortissement : `none` sans tableau, `yearly` une ligne par année, `per_period` une ligne par échéance. Un tableau trop long est refusé : choisissez alors `yearly`. Par défaut : `none`. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `loan`

Vous demandez : « Quelle mensualité pour 15 000 € à 4,5 % sur 48 mois, avec le tableau par année ? »

Paramètres envoyés :

```json
{
  "principal": 15000,
  "annual_rate_percent": 4.5,
  "term_months": 48,
  "schedule": "yearly"
}
```

Réponse de l'outil :

```json
{
  "operation": "loan",
  "result": {
    "payment": 342.05,
    "payment_frequency": "monthly",
    "number_of_payments": 48,
    "total_interest": 1418.51,
    "total_cost": 16418.51,
    "schedule": {
      "columns": [
        "year",
        "payment",
        "interest",
        "principal",
        "balance"
      ],
      "rows": [
        [
          1,
          4104.63,
          603.37,
          3501.26,
          11498.74
        ],
        [
          2,
          4104.63,
          442.53,
          3662.1,
          7836.64
        ],
        [
          3,
          4104.63,
          274.29,
          3830.34,
          4006.3
        ],
        [
          4,
          4104.63,
          98.32,
          4006.3,
          0
        ]
      ]
    }
  },
  "assumptions": [
    "The yearly rate is nominal: it is divided by 12. Payments are made at the end of each period.",
    "Totals use the unrounded payment, so a bank that rounds each payment can differ by a few cents. Borrower insurance is not included.",
    "Each amount of the schedule is rounded on its own, so a row can be off by one cent."
  ]
}
```

La mensualité est de 342,05 € et les intérêts font 1 418,51 € en tout. Chaque ligne du tableau donne l'année, le total payé, les intérêts, le capital remboursé et le capital restant dû.

## À savoir

- Le taux est nominal : il est divisé par 12 pour des mensualités. Ce n'est pas le TAEG.
- L'assurance emprunteur n'est pas comprise.
- Les totaux utilisent la mensualité non arrondie : ceux d'une banque peuvent différer de quelques centimes.
- Le résultat est un calcul, pas une offre de prêt ni un conseil.

## Questions fréquentes

### Combien coûte un prêt plus long ?

La mensualité baisse, mais les intérêts augmentent. Pour 10 000 € à 5 %, 36 mois donnent 299,71 € par mois et 789,52 € d'intérêts ; 60 mois donnent 188,71 € par mois et 1 322,74 € d'intérêts.

### Que change un versement supplémentaire chaque mois ?

Il raccourcit le prêt et réduit les intérêts. Avec 50 € de plus par mois sur 10 000 € à 5 % et 60 mois, le prêt se termine 13 mois plus tôt et les intérêts baissent de 310,04 €. Les frais de remboursement anticipé éventuels ne sont pas comptés.

### Quelle est la différence entre taux nominal et TAEG ?

Le taux nominal sert à calculer les intérêts. Le TAEG ajoute les frais obligatoires, comme les frais de dossier et l'assurance si elle est exigée. C'est le taux nominal qu'il faut donner à `loan`.

## Outils proches

- [Calculer la mensualité d'un prêt immobilier avec apport](mortgage-simulation-pret-immobilier-mensualite.md) : `mortgage`
- [Calculer des intérêts composés, avec ou sans versement mensuel](compound-interest-calculer-interets-composes-epargne.md) : `compound_interest`
- [Calculer des intérêts simples : formule, total et par an](simple-interest-calculer-interets-simples.md) : `simple_interest`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
