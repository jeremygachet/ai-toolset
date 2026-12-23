---
title: "Calculer un âge exact à partir d'une date de naissance"
description: "Donne l'âge en années, mois et jours à la date de votre choix, le nombre de jours vécus, le jour de naissance et le temps avant le prochain anniversaire."
lang: fr
---

[English](../../tools/calculate-age-exact-birthday-years-old.md)

# Calculer un âge exact à partir d'une date de naissance

`calculate_age` calcule l'âge exact d'une personne à une date donnée, en années, mois et jours. Une personne née le 17 juin 1984 a 42 ans, 6 mois et 3 jours le 20 décembre 2026. L'outil donne aussi le nombre total de jours, le jour de la semaine de la naissance et la date du prochain anniversaire.

Outil `calculate_age` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `calculate_age` ?

- Vérifier l'âge d'une personne à la date d'une inscription, d'un examen ou d'un départ.
- Connaître l'ancienneté exacte d'un salarié, d'une entreprise ou d'un équipement à partir de sa date de début.
- Savoir quel jour de la semaine quelqu'un est né et combien de jours restent avant son anniversaire.

## Comment lancer `calculate_age` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quel âge a une personne née le 17/06/1984 au 20/12/2026 ?
/toolset née le 03/09/1958, quel âge aura-t-elle le 01/01/2027 ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset calculate_age 1984-06-17 2026-12-20
```

## Quels paramètres donner à `calculate_age` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `birth_date` | texte | Oui | La date de naissance, au format AAAA-MM-JJ. |
| `as_of_date` | texte | Oui | La date à laquelle calculer l'âge, au format AAAA-MM-JJ. Elle ne peut pas précéder la naissance. Pour l'âge d'aujourd'hui, Claude donne la date du jour. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `calculate_age`

Vous demandez : « Quel âge a une personne née le 17/06/1984 au 20/12/2026 ? »

Paramètres envoyés :

```json
{
  "birth_date": "1984-06-17",
  "as_of_date": "2026-12-20"
}
```

Réponse de l'outil :

```json
{
  "operation": "calculate_age",
  "result": {
    "years": 42,
    "months": 6,
    "days": 3,
    "total_days": 15526,
    "birth_weekday": "Sunday",
    "next_birthday": "2027-06-17",
    "days_until_next_birthday": 179
  }
}
```

Cette personne, née un dimanche, a 42 ans, 6 mois et 3 jours. Son prochain anniversaire est le 17 juin 2027, dans 179 jours.

## À savoir

- Pour une naissance un 29 février, l'anniversaire est fixé au 28 février les années non bissextiles. Certaines règles officielles choisissent une autre date.
- Si la date demandée est l'anniversaire lui-même, le prochain anniversaire indiqué est celui de l'année suivante.

## Questions fréquentes

### Quel âge a-t-on quand on est né un 29 février ?

Le même âge que tout le monde : seul le jour de l'anniversaire change. `calculate_age` le place au 28 février les années ordinaires. Une personne née le 29 février 2000 a donc 26 ans dès le 28 février 2026.

### Comment connaître le jour de la semaine de sa naissance ?

Donnez votre date de naissance à `calculate_age` : le champ `birth_weekday` contient le jour, en anglais. Pour le 17 juin 1984, il indique `Sunday`, c'est-à-dire dimanche.

### Comment calculer une ancienneté en années et en mois ?

Utilisez la date d'embauche comme `birth_date` et la date voulue comme `as_of_date`. Les champs `years`, `months` et `days` donnent l'ancienneté de calendrier, sans tenir compte des absences ni des règles d'une convention collective.

## Outils proches

- [Calculer le nombre de jours entre deux dates](date-difference-nombre-jours-entre-dates.md) : `date_difference`
- [Ajouter des jours ou des mois à une date, calculer une échéance](add-to-date-ajouter-jours-mois-echeance.md) : `add_to_date`
- [Écrire un écart de temps en mots : « dans 15 jours »](relative-time-ecart-temps-en-mots.md) : `relative_time`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
