---
title: "Calculer le nombre de jours entre deux dates"
description: "Compte les jours, semaines, mois et années entre deux dates, avec ou sans le dernier jour, et sépare les jours de semaine des week-ends."
lang: fr
---

[English](../../tools/date-difference-days-between-weeks-months-count.md)

# Calculer le nombre de jours entre deux dates

`date_difference` calcule l'écart entre deux dates : total en jours, semaines complètes, et durée en années, mois et jours. Du 20 décembre 2026 au 14 juillet 2027, il y a 206 jours, soit 6 mois et 24 jours. L'outil donne aussi le total avec les deux dates comprises : ici, 207 jours.

Outil `date_difference` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `date_difference` ?

- Compter les jours qui restent avant une livraison, un départ ou une fin de contrat.
- Mesurer la durée d'un projet ou d'un séjour, avec ou sans le dernier jour.
- Séparer les jours de semaine et les week-ends d'une période.

## Comment lancer `date_difference` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset combien de jours entre le 20/12/2026 et le 14/07/2027 ?
/toolset combien de mois et de jours du 15/03/2024 au 20/12/2026 ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset date_difference 2026-12-20 2027-07-14
```

## Quels paramètres donner à `date_difference` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `start_date` | texte | Oui | La première date, au format AAAA-MM-JJ. |
| `end_date` | texte | Oui | La seconde date, au format AAAA-MM-JJ. Si elle est avant la première, les nombres restent positifs et `direction` vaut `backward`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `date_difference`

Vous demandez : « Combien de jours entre le 20/12/2026 et le 14/07/2027 ? »

Paramètres envoyés :

```json
{
  "start_date": "2026-12-20",
  "end_date": "2027-07-14"
}
```

Réponse de l'outil :

```json
{
  "operation": "date_difference",
  "result": {
    "direction": "forward",
    "total_days": 206,
    "total_days_inclusive": 207,
    "years": 0,
    "months": 6,
    "days": 24,
    "full_weeks": 29,
    "weekdays": 147,
    "weekend_days": 59
  },
  "assumptions": [
    "total_days, weekdays and weekend_days count the earlier date and not the later one; total_days_inclusive counts both.",
    "weekend_days are Saturdays and Sundays. Public holidays are not taken into account."
  ]
}
```

Il y a 206 jours d'écart, ou 207 en comptant les deux dates. Cela fait 6 mois et 24 jours, dont 147 jours du lundi au vendredi.

## À savoir

- `total_days`, `weekdays` et `weekend_days` comptent la première date et pas la dernière. `total_days_inclusive` compte les deux.
- Les jours fériés ne sont pas retirés des jours de semaine.
- Les heures ne sont pas prises en compte : pour un écart en heures et en minutes, utilisez `duration_between`.

## Questions fréquentes

### Faut-il compter le premier et le dernier jour ?

Cela dépend de ce que vous mesurez. Du 20 au 25 décembre, il y a 5 nuits (`total_days`), mais 6 jours de présence (`total_days_inclusive`). L'outil donne les deux nombres pour que vous choisissiez le bon.

### Combien de mois y a-t-il entre deux dates ?

Regardez `years`, `months` et `days` dans la réponse. Du 15 mars 2024 au 20 décembre 2026, l'outil trouve 2 ans, 9 mois et 5 jours, soit 33 mois complets et 5 jours.

## Outils proches

- [Calculer les jours ouvrés entre deux dates, fériés déduits](count-working-days-jours-ouvres-feries.md) : `count_working_days`
- [Calculer la durée entre deux heures, même sur deux jours](duration-between-calculer-heures-ecoulees.md) : `duration_between`
- [Ajouter des jours ou des mois à une date, calculer une échéance](add-to-date-ajouter-jours-mois-echeance.md) : `add_to_date`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
