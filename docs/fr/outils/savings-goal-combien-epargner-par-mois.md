---
title: "Combien épargner par mois pour atteindre une somme ?"
description: "Trouve le versement mensuel nécessaire pour atteindre un objectif d'épargne à une date donnée, avec l'épargne déjà disponible et un taux d'intérêt facultatif."
lang: fr
---

[English](../../tools/savings-goal-how-much-to-save-monthly.md)

# Combien épargner par mois pour atteindre une somme ?

`savings_goal` calcule combien mettre de côté chaque mois pour atteindre une somme dans un délai donné. Par exemple, pour réunir 12 000 € en 12 mois sans intérêts, il faut 1 000 € par mois. L'outil tient compte de l'épargne que vous avez déjà et d'un taux annuel. Il arrondit le versement au centime supérieur.

Outil `savings_goal` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `savings_goal` ?

- Préparer un apport, un voyage ou l'achat d'un équipement.
- Vérifier si un objectif est réaliste avec votre budget mensuel.
- Constituer une réserve dans une association ou une petite entreprise.

## Comment lancer `savings_goal` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset combien épargner par mois pour avoir 5 000 € dans 24 mois à 0 % ?
/toolset objectif 10 000 € en 36 mois à 2 %, avec 1 500 € déjà épargnés
```

Ou appelez cet outil directement par son nom :

```text
/toolset savings_goal 12000 0 12
```

## Quels paramètres donner à `savings_goal` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `target_amount` | nombre | Oui | La somme à atteindre. |
| `annual_return_percent` | nombre | Oui | Le taux d'intérêt par an : 2 veut dire 2 %. Indiquez 0 pour une épargne sans intérêts. Maximum : 100 %. |
| `months` | nombre entier | Oui | Le délai en mois, de 1 à 1200. |
| `current_savings` | nombre | Non | L'épargne déjà disponible. Par défaut : 0. |
| `schedule` | `none`, `yearly`, `per_period` | Non | Le tableau d'évolution : `none` sans tableau, `yearly` une ligne par année, `per_period` une ligne par mois. Par défaut : `none`. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `savings_goal`

Vous demandez : « J'ai 1 500 € et je veux 10 000 € dans 3 ans, avec un livret à 2 %. Combien par mois ? »

Paramètres envoyés :

```json
{
  "target_amount": 10000,
  "annual_return_percent": 2,
  "months": 36,
  "current_savings": 1500
}
```

Réponse de l'outil :

```json
{
  "operation": "savings_goal",
  "result": {
    "monthly_deposit": 226.8,
    "final_balance": 10000.18,
    "total_paid_in": 9664.8,
    "total_interest": 335.38
  },
  "assumptions": [
    "Deposits are made at the end of each month, and the yearly rate is divided by 12. The deposit is rounded up, so that the target is reached.",
    "total_paid_in includes the current savings."
  ]
}
```

Il faut verser 226,80 € à la fin de chaque mois. Sur les 10 000,18 € obtenus, 9 664,80 € viennent de vous, épargne de départ comprise, et 335,38 € viennent des intérêts.

## À savoir

- Les versements se font à la fin de chaque mois et le taux annuel est divisé par 12. Un livret réel peut compter les intérêts autrement.
- Le taux est supposé constant. Les impôts et l'inflation ne sont pas comptés.

## Questions fréquentes

### Pourquoi le total obtenu dépasse-t-il un peu l'objectif ?

Parce que le versement est arrondi au centime supérieur, pour que la somme soit bien atteinte. Pour 3 000 € en 18 mois sans intérêts, l'outil donne 166,67 € par mois, soit 3 000,06 € au total.

### Que répond l'outil si j'ai déjà assez d'épargne ?

Il donne un versement de 0 et ajoute `reached_without_deposits`. C'est aussi le cas quand les seuls intérêts de votre épargne suffisent pour atteindre la somme à temps.

## Outils proches

- [Calculer la valeur future d'un versement mensuel programmé](recurring-investment-versement-mensuel-programme.md) : `recurring_investment`
- [Calculer des intérêts composés, avec ou sans versement mensuel](compound-interest-calculer-interets-composes-epargne.md) : `compound_interest`
- [Calculer la mensualité d'un prêt immobilier avec apport](mortgage-simulation-pret-immobilier-mensualite.md) : `mortgage`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
