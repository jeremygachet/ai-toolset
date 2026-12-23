---
title: "Calculer les jours ouvrés entre deux dates, fériés déduits"
description: "Compte les jours travaillés d'une période en retirant vos jours de repos et les jours fériés indiqués. Convient aux jours ouvrés et aux jours ouvrables."
lang: fr
---

[English](../../tools/count-working-days-business-days-public-holidays.md)

# Calculer les jours ouvrés entre deux dates, fériés déduits

`count_working_days` compte les jours travaillés entre deux dates. Vous choisissez les jours de repos de la semaine et les jours fériés à retirer. En décembre 2026, avec samedi et dimanche non travaillés et le 25 décembre férié, il trouve 22 jours ouvrés. Si seul le dimanche est un jour de repos, il en trouve 26.

Outil `count_working_days` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `count_working_days` ?

- Préparer un planning, une charge de travail ou un nombre de jours à facturer pour le mois.
- Compter les jours d'un congé en jours ouvrés ou en jours ouvrables.
- Estimer un délai de livraison exprimé en jours travaillés.

## Comment lancer `count_working_days` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset combien de jours ouvrés en décembre 2026, avec le 25/12/2026 férié ?
/toolset jours travaillés du 01/05/2026 au 31/05/2026 inclus, sans les week-ends ni les 1er, 8, 14 et 25 mai
/toolset jours ouvrables du 01/12/2026 au 31/12/2026 inclus, repos le dimanche, 25/12/2026 férié
```

Ou appelez cet outil directement par son nom :

```text
/toolset count_working_days 2026-12-01 2026-12-31 true saturday,sunday 2026-12-25
```

## Quels paramètres donner à `count_working_days` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `start_date` | texte | Oui | Le premier jour de la période, au format AAAA-MM-JJ. Il est toujours compté. |
| `end_date` | texte | Oui | Le dernier jour de la période, au format AAAA-MM-JJ. Il ne peut pas précéder le premier. |
| `include_end_date` | `true` ou `false` | Oui | `true` pour compter aussi le dernier jour, `false` pour l'exclure. |
| `weekend_days` | liste : `sunday`, `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday` | Oui | Les jours de repos de la semaine, en anglais : `saturday` et `sunday` pour des jours ouvrés, `sunday` seul pour des jours ouvrables. |
| `holidays` | liste : texte | Oui | Les jours fériés à retirer, au format AAAA-MM-JJ. Donnez `[]` s'il n'y en a pas. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `count_working_days`

Vous demandez : « Combien de jours ouvrés en décembre 2026, avec le 25/12/2026 férié ? »

Paramètres envoyés :

```json
{
  "start_date": "2026-12-01",
  "end_date": "2026-12-31",
  "include_end_date": true,
  "weekend_days": [
    "saturday",
    "sunday"
  ],
  "holidays": [
    "2026-12-25"
  ]
}
```

Réponse de l'outil :

```json
{
  "operation": "count_working_days",
  "result": {
    "working_days": 22,
    "calendar_days": 31,
    "weekend_days": 8,
    "holidays_left_out": [
      "2026-12-25"
    ]
  },
  "assumptions": [
    "The start date is counted, and the end date is counted too.",
    "Only the holidays given are left out; none are built in."
  ]
}
```

Décembre 2026 a 31 jours. Sans les 8 jours de week-end et le vendredi 25 décembre, il reste 22 jours ouvrés.

## À savoir

- L'outil ne contient aucune liste de jours fériés. Vérifiez les dates que vous donnez ou que Claude propose, surtout pour l'Alsace-Moselle, l'outre-mer ou un autre pays.
- Un jour férié qui tombe un jour de repos ou en dehors de la période ne change rien ; l'outil le signale.
- Les demi-journées et les ponts ne sont pas prévus. Pour un pont, ajoutez sa date à `holidays`.

## Questions fréquentes

### Quelle est la différence entre jours ouvrés et jours ouvrables ?

Les jours ouvrés sont les jours réellement travaillés, le plus souvent du lundi au vendredi. Les jours ouvrables vont en général du lundi au samedi. Dans les deux cas, on retire les jours fériés non travaillés.

### Combien y a-t-il de jours ouvrés en mai 2026 en France ?

Il y en a 17, du lundi au vendredi, si l'on retire les 1er, 8, 14 et 25 mai. Il y en a 18 si le lundi de Pentecôte, le 25 mai, est travaillé dans votre entreprise.

### Comment compter les jours travaillés si je ne travaille pas le mercredi ?

Indiquez le mercredi comme jour de repos, avec le samedi et le dimanche. Dans `weekend_days`, cela donne `wednesday`, `saturday` et `sunday`.

## Outils proches

- [Calculer le nombre de jours entre deux dates](date-difference-nombre-jours-entre-dates.md) : `date_difference`
- [Ajouter des jours ou des mois à une date, calculer une échéance](add-to-date-ajouter-jours-mois-echeance.md) : `add_to_date`
- [Trouver le numéro de semaine d'une date (norme ISO)](iso-week-info-numero-semaine-trimestre.md) : `iso_week_info`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
