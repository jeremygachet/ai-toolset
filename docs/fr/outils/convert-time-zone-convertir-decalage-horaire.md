---
title: "Convertir une heure entre deux fuseaux horaires"
description: "Trouve l'heure locale d'un rendez-vous dans une autre ville, à la bonne date, avec le décalage réel de ce jour-là et l'heure d'été ou d'hiver."
lang: fr
---

[English](../../tools/convert-time-zone-city-hour-difference-meeting.md)

# Convertir une heure entre deux fuseaux horaires

`convert_time_zone` convertit une date et une heure d'un fuseau horaire à un autre. Le 12 janvier 2027, 15 h à Paris correspond à 9 h à New York, avec 6 heures de moins. L'outil applique le décalage du jour demandé, donc l'heure d'été ou d'hiver de chaque pays.

Outil `convert_time_zone` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `convert_time_zone` ?

- Donner l'heure d'une réunion à un collègue ou à un client à l'étranger.
- Lire une heure UTC trouvée dans un journal technique ou une invitation.
- Vérifier si un appel tombe la veille ou le lendemain pour l'autre personne.

## Comment lancer `convert_time_zone` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset 15h à Paris le 12/01/2027, quelle heure est-il à New York ?
/toolset convertis 18h UTC le 12/01/2027 en heure de Paris
/toolset 9h à Tokyo le 12/01/2027, ça fait quelle heure à Paris ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset convert_time_zone 2027-01-12T15:00:00 Europe/Paris America/New_York
```

## Quels paramètres donner à `convert_time_zone` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `datetime` | texte | Oui | La date et l'heure locales dans le fuseau de départ, comme `2027-01-12T15:00:00`, sans `Z` ni décalage. |
| `from_time_zone` | texte | Oui | Le fuseau de départ, au format Région/Ville comme `Europe/Paris`, ou `UTC`. |
| `to_time_zone` | texte | Oui | Le fuseau d'arrivée, dans le même format, comme `America/New_York`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `convert_time_zone`

Vous demandez : « 15h à Paris le 12/01/2027, quelle heure est-il à New York ? »

Paramètres envoyés :

```json
{
  "datetime": "2027-01-12T15:00:00",
  "from_time_zone": "Europe/Paris",
  "to_time_zone": "America/New_York"
}
```

Réponse de l'outil :

```json
{
  "operation": "convert_time_zone",
  "result": {
    "datetime": "2027-01-12 09:00:00",
    "time_zone": "America/New_York",
    "utc_offset": "UTC-05:00",
    "from_utc_offset": "UTC+01:00",
    "difference_hours": -6
  }
}
```

Il est 9 h à New York, le même jour. New York est à UTC-05:00 et Paris à UTC+01:00 : l'écart est de 6 heures.

## À savoir

- Les abréviations comme EST ou CET sont refusées. Claude les remplace par une ville, par exemple `America/New_York`.
- Le jour d'un changement d'heure, une heure sautée ou répétée est refusée. Le message donne les deux heures UTC possibles.
- L'outil convertit vers un seul fuseau à la fois. Pour plusieurs villes, utilisez `time_in_zones`.

## Questions fréquentes

### Quel est le décalage horaire entre Paris et New York ?

Il est de 6 heures la plupart de l'année, et de 5 heures pendant quelques semaines en mars et à l'automne. Les deux pays ne changent pas d'heure le même jour. Le 22 mars 2027, par exemple, 15 h à Paris correspond à 10 h à New York.

### Comment passer de l'heure UTC à l'heure française ?

Ajoutez 1 heure en hiver et 2 heures en été pour la France métropolitaine. 18 h UTC le 12 janvier 2027 correspond à 19 h à Paris. `convert_time_zone` choisit le bon décalage d'après la date.

## Outils proches

- [Quelle heure est-il à Montréal, Tokyo ou La Réunion ?](time-in-zones-heure-actuelle-plusieurs-villes.md) : `time_in_zones`
- [Calculer la durée entre deux heures, même sur deux jours](duration-between-calculer-heures-ecoulees.md) : `duration_between`
- [Convertir une date en ISO 8601 et en timestamp Unix](format-datetime-date-iso-8601-heure-unix.md) : `format_datetime`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
