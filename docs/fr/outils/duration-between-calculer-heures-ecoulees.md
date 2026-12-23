---
title: "Calculer la durée entre deux heures, même sur deux jours"
description: "Donne le temps réel écoulé entre deux dates avec heure, en heures et minutes, en tenant compte du passage à l'heure d'été ou d'hiver."
lang: fr
---

[English](../../tools/duration-between-hours-elapsed-overnight-clock-change.md)

# Calculer la durée entre deux heures, même sur deux jours

`duration_between` calcule le temps écoulé entre deux moments précis, avec date et heure. De 22 h 15 le 18 décembre 2026 à 6 h 45 le lendemain, il trouve 8 h 30, soit 8,5 heures. Il tient compte des changements d'heure : à Paris, la nuit du 28 au 29 mars 2026 dure une heure de moins.

Outil `duration_between` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `duration_between` ?

- Compter les heures d'une nuit de travail ou d'une intervention qui passe minuit.
- Mesurer la durée d'une panne entre son début et sa fin.
- Calculer un temps de trajet entre deux villes de fuseaux différents.

## Comment lancer `duration_between` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset combien de temps entre 22h15 le 18/12/2026 et 6h45 le 19/12/2026 à Paris ?
/toolset durée du 28/03/2026 à 22h au 29/03/2026 à 6h, heure de Paris
/toolset durée d'un incident du 18/12/2026 à 8h45 au 18/12/2026 à 17h20, heure de Paris
```

Ou appelez cet outil directement par son nom :

```text
/toolset duration_between 2026-12-18T22:15:00 2026-12-19T06:45:00 Europe/Paris
```

## Quels paramètres donner à `duration_between` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `start_datetime` | texte | Oui | Le début, au format ISO 8601 : `2026-12-18T22:15:00`, avec un décalage comme `+01:00` ou un `Z` si vous le connaissez. |
| `end_datetime` | texte | Oui | La fin, dans le même format. L'heure est obligatoire pour les deux valeurs. |
| `time_zone` | texte | Non | Le fuseau, comme `Europe/Paris`. Il est nécessaire si une des valeurs n'a ni décalage ni `Z`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `duration_between`

Vous demandez : « J'ai travaillé de 22 h le 28/03/2026 à 6 h le 29/03/2026 à Paris. Combien d'heures ? »

Paramètres envoyés :

```json
{
  "start_datetime": "2026-03-28T22:00:00",
  "end_datetime": "2026-03-29T06:00:00",
  "time_zone": "Europe/Paris"
}
```

Réponse de l'outil :

```json
{
  "operation": "duration_between",
  "result": {
    "direction": "forward",
    "duration": "07:00:00",
    "total_seconds": 25200,
    "total_minutes": 420,
    "total_hours": 7,
    "total_days": 0.291667
  },
  "assumptions": [
    "This is the real time elapsed, clock changes included; a day is 24 hours. duration is hours:minutes:seconds."
  ]
}
```

La durée réelle est de 7 heures, et non 8 : cette nuit-là, l'horloge passe directement de 2 h à 3 h.

## À savoir

- Le résultat est le temps réel écoulé. Les pauses ne sont pas déduites ; retirez-les avec `add_subtract_durations`.
- Une heure qui n'existe pas, ou qui existe deux fois le jour d'un changement d'heure, est refusée avec une explication.
- Dans `total_days`, un jour vaut toujours 24 heures.

## Questions fréquentes

### Combien d'heures dure la nuit du passage à l'heure d'hiver ?

Elle dure une heure de plus. À Paris, de 22 h le 24 octobre 2026 à 6 h le 25 octobre, il s'écoule 9 heures, car l'horloge revient de 3 h à 2 h.

### Comment calculer une durée qui passe minuit ?

Donnez la date de chaque heure : le programme n'a alors aucun doute sur le jour. De 22 h 15 le 18 décembre à 6 h 45 le 19 décembre, il compte 8 h 30.

### Comment calculer la durée d'un vol entre deux fuseaux ?

Donnez chaque heure locale avec son décalage, par exemple `+01:00` pour Paris en hiver et `-05:00` pour New York. L'outil compare alors les deux instants réels, sans utiliser `time_zone`.

## Outils proches

- [Additionner des heures et des minutes : total et décimales](add-subtract-durations-additionner-heures-minutes.md) : `add_subtract_durations`
- [Calculer le nombre de jours entre deux dates](date-difference-nombre-jours-entre-dates.md) : `date_difference`
- [Convertir une heure entre deux fuseaux horaires](convert-time-zone-convertir-decalage-horaire.md) : `convert_time_zone`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
