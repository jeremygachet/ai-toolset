---
title: "Quelle heure est-il à Montréal, Tokyo ou La Réunion ?"
description: "Affiche en une fois l'heure de plusieurs villes du monde, maintenant ou à un moment précis, avec la date locale et le décalage UTC de chacune."
lang: fr
---

[English](../../tools/time-in-zones-world-clock-cities-now.md)

# Quelle heure est-il à Montréal, Tokyo ou La Réunion ?

`time_in_zones` donne l'heure locale de plusieurs villes au même instant, maintenant ou à un moment choisi. Le 12 janvier 2027, quand il est 15 h à Paris, il est 9 h à Montréal et 23 h à Tokyo. Chaque ligne indique la date locale et le décalage avec l'heure UTC.

Outil `time_in_zones` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `time_in_zones` ?

- Savoir si c'est le bon moment pour appeler une équipe à l'étranger.
- Annoncer un événement en ligne avec l'heure de chaque pays.
- Chercher un créneau acceptable pour des participants sur plusieurs continents.

## Comment lancer `time_in_zones` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quelle heure est-il à Paris, Montréal et La Réunion ?
/toolset 15h à Paris le 12/01/2027 : donne l'heure à Montréal et à Tokyo
```

Ou appelez cet outil directement par son nom :

```text
/toolset time_in_zones Europe/Paris America/Montreal Asia/Tokyo
```

## Quels paramètres donner à `time_in_zones` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `time_zones` | liste : texte | Oui | La liste des fuseaux, au format Région/Ville, comme `Europe/Paris`, `America/Montreal` ou `Indian/Reunion`. |
| `at_datetime` | texte | Non | Le moment voulu, avec `Z` ou un décalage, comme `2027-01-12T15:00:00+01:00`. Par défaut : maintenant, d'après l'horloge de votre ordinateur. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `time_in_zones`

Vous demandez : « 15h à Paris le 12/01/2027 : donne l'heure à Montréal et à Tokyo »

Paramètres envoyés :

```json
{
  "time_zones": [
    "Europe/Paris",
    "America/Montreal",
    "Asia/Tokyo"
  ],
  "at_datetime": "2027-01-12T15:00:00+01:00"
}
```

Réponse de l'outil :

```json
{
  "operation": "time_in_zones",
  "result": {
    "at_utc": "2027-01-12T14:00:00.000Z",
    "zones": [
      {
        "time_zone": "Europe/Paris",
        "datetime": "2027-01-12T15:00:00+01:00"
      },
      {
        "time_zone": "America/Montreal",
        "datetime": "2027-01-12T09:00:00-05:00"
      },
      {
        "time_zone": "Asia/Tokyo",
        "datetime": "2027-01-12T23:00:00+09:00"
      }
    ]
  }
}
```

À cet instant, il est 15 h à Paris, 9 h à Montréal et 23 h à Tokyo, le même jour.

## À savoir

- Sans `at_datetime`, l'heure vient de votre ordinateur : si son horloge est fausse, le résultat l'est aussi.
- Un nom de ville seul, comme `Paris`, est refusé par le programme. Claude écrit le nom complet du fuseau.

## Questions fréquentes

### Comment trouver une heure de réunion pour plusieurs pays ?

Choisissez une heure dans votre ville, puis demandez l'heure des autres villes au même moment. Si une ville est en pleine nuit, recommencez avec une autre heure. L'outil affiche les heures ; il ne choisit pas le créneau à votre place.

### Quel est le nom du fuseau horaire de La Réunion ?

C'est `Indian/Reunion`, à UTC+04:00. L'écart avec Paris est de 3 heures en hiver et de 2 heures en été, car La Réunion ne change pas d'heure.

## Outils proches

- [Convertir une heure entre deux fuseaux horaires](convert-time-zone-convertir-decalage-horaire.md) : `convert_time_zone`
- [Convertir une date en ISO 8601 et en timestamp Unix](format-datetime-date-iso-8601-heure-unix.md) : `format_datetime`
- [Écrire un écart de temps en mots : « dans 15 jours »](relative-time-ecart-temps-en-mots.md) : `relative_time`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
