---
title: "Ajouter des jours ou des mois à une date, calculer une échéance"
description: "Trouve la date dans 30 jours, dans 3 mois ou il y a 6 semaines, avec le jour de la semaine. Les fins de mois et les années bissextiles sont gérées."
lang: fr
---

[English](../../tools/add-to-date-days-months-deadline-expiry.md)

# Ajouter des jours ou des mois à une date, calculer une échéance

`add_to_date` ajoute ou retire des années, des mois, des semaines ou des jours à une date, et donne la date obtenue avec son jour de la semaine. Par exemple, le 20 décembre 2026 plus 30 jours donne le mardi 19 janvier 2027. Si le mois d'arrivée est trop court, l'outil prend son dernier jour et le dit.

Outil `add_to_date` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `add_to_date` ?

- Calculer la date limite de paiement d'une facture à 30 ou 45 jours.
- Trouver la fin d'un contrat, d'une garantie ou d'un abonnement de plusieurs mois.
- Remonter dans le temps, par exemple pour fixer un rappel six semaines avant un événement.

## Comment lancer `add_to_date` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quel jour sera-t-on 30 jours après le 20/12/2026 ?
/toolset ajoute 6 mois au 15/09/2026
/toolset quelle date tombe 6 semaines avant le 20/12/2026 ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset add_to_date 2026-12-20 days=30
```

## Quels paramètres donner à `add_to_date` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `start_date` | texte | Oui | La date de départ, au format AAAA-MM-JJ. |
| `years` | nombre entier | Non | Le nombre d'années à ajouter. Un nombre négatif les retire. |
| `months` | nombre entier | Non | Le nombre de mois à ajouter. Un nombre négatif les retire. |
| `weeks` | nombre entier | Non | Le nombre de semaines à ajouter. Un nombre négatif les retire. |
| `days` | nombre entier | Non | Le nombre de jours à ajouter. Un nombre négatif les retire. Il faut au moins une valeur parmi `years`, `months`, `weeks` et `days`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `add_to_date`

Vous demandez : « Le 30 novembre 2026 plus 3 mois, ça tombe quand ? »

Paramètres envoyés :

```json
{
  "start_date": "2026-11-30",
  "months": 3
}
```

Réponse de l'outil :

```json
{
  "operation": "add_to_date",
  "result": {
    "date": "2027-02-28",
    "weekday": "Sunday",
    "days_moved": 90
  },
  "assumptions": [
    "The month reached has no day 30, so its last day is used."
  ]
}
```

Février 2027 n'a pas de 30 : l'outil prend son dernier jour, le dimanche 28 février 2027, soit 90 jours plus tard.

## À savoir

- Les jours ajoutés sont des jours de calendrier : samedis, dimanches et jours fériés compris. Pour compter des jours travaillés, utilisez `count_working_days`.
- Les années et les mois sont ajoutés d'abord, puis les semaines et les jours.
- L'outil fait un calcul de calendrier. Il n'applique pas les règles propres à un délai légal ou à un contrat.

## Questions fréquentes

### Quelle est la différence entre ajouter 1 mois et ajouter 30 jours ?

Un mois garde le même numéro de jour, alors que 30 jours avancent toujours de 30 jours. Depuis le 1er décembre 2026, 2 mois mènent au 1er février 2027, soit 62 jours, et non 60.

### Que donne le 31 janvier plus un mois ?

Le 28 février, ou le 29 les années bissextiles. Comme février n'a pas de 31, `add_to_date` choisit le dernier jour du mois et le signale dans sa réponse.

## Outils proches

- [Calculer le nombre de jours entre deux dates](date-difference-nombre-jours-entre-dates.md) : `date_difference`
- [Calculer les jours ouvrés entre deux dates, fériés déduits](count-working-days-jours-ouvres-feries.md) : `count_working_days`
- [Trouver le numéro de semaine d'une date (norme ISO)](iso-week-info-numero-semaine-trimestre.md) : `iso_week_info`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
