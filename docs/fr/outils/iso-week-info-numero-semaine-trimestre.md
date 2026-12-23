---
title: "Trouver le numéro de semaine d'une date (norme ISO)"
description: "Donne le numéro de semaine d'une date comme sur les calendriers français, avec son lundi, son dimanche, le jour de l'année et le trimestre."
lang: fr
---

[English](../../tools/iso-week-info-quarter-day-of-year-number.md)

# Trouver le numéro de semaine d'une date (norme ISO)

`iso_week_info` donne le numéro de semaine d'une date selon la norme ISO 8601, celle des calendriers français. Le 20 décembre 2026 est un dimanche de la semaine 51, qui va du 14 au 20 décembre. L'outil donne aussi le jour de l'année, le trimestre et le nombre de semaines de l'année.

Outil `iso_week_info` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `iso_week_info` ?

- Écrire un planning ou un compte rendu par numéro de semaine.
- Retrouver le lundi et le dimanche d'une semaine pour un rapport hebdomadaire.
- Ranger des dates par trimestre ou par année de semaine.

## Comment lancer `iso_week_info` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quel est le numéro de semaine du 20/12/2026 ?
/toolset le 15/03/2027 est dans quelle semaine et quel trimestre ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset iso_week_info 2026-12-20
```

## Quels paramètres donner à `iso_week_info` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `date` | texte | Oui | La date à situer, au format AAAA-MM-JJ. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `iso_week_info`

Vous demandez : « Dans quelle semaine tombe le 1er janvier 2027 ? »

Paramètres envoyés :

```json
{
  "date": "2027-01-01"
}
```

Réponse de l'outil :

```json
{
  "operation": "iso_week_info",
  "result": {
    "week": 53,
    "week_year": 2026,
    "weekday": "Friday",
    "week_start": "2026-12-28",
    "week_end": "2027-01-03",
    "weeks_in_week_year": 53,
    "day_of_year": 1,
    "days_in_year": 365,
    "quarter": 1
  },
  "assumptions": [
    "ISO weeks, as used in France: they start on Monday, and week 1 holds the first Thursday of the year. US week numbers differ."
  ]
}
```

Le vendredi 1er janvier 2027 appartient à la semaine 53 de 2026, qui va du lundi 28 décembre au dimanche 3 janvier.

## À savoir

- Les semaines commencent le lundi. Les numéros utilisés aux États-Unis suivent une autre règle et peuvent différer.
- L'année de la semaine (`week_year`) peut différer de l'année de la date autour du 1er janvier. Gardez les deux ensemble quand vous notez une semaine.
- L'outil part d'une date. Il ne cherche pas directement les dates d'un numéro de semaine.

## Questions fréquentes

### Pourquoi le 1er janvier peut-il être en semaine 53 ?

Parce que la semaine 1 est celle qui contient le premier jeudi de l'année. Si le 1er janvier tombe un vendredi, un samedi ou un dimanche, il appartient encore à la dernière semaine de l'année précédente.

### L'année 2026 a-t-elle 52 ou 53 semaines ?

2026 a 53 semaines : la dernière va du 28 décembre 2026 au 3 janvier 2027. L'année 2027 en a 52. Le champ `weeks_in_week_year` donne ce nombre pour n'importe quelle année.

## Outils proches

- [Convertir une date en ISO 8601 et en timestamp Unix](format-datetime-date-iso-8601-heure-unix.md) : `format_datetime`
- [Calculer le nombre de jours entre deux dates](date-difference-nombre-jours-entre-dates.md) : `date_difference`
- [Calculer les jours ouvrés entre deux dates, fériés déduits](count-working-days-jours-ouvres-feries.md) : `count_working_days`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
