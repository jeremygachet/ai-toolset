---
title: "Convertir une date en ISO 8601 et en timestamp Unix"
description: "Écrivez une date et une heure sous toutes les formes techniques : UTC, heure locale avec décalage, secondes et millisecondes Unix, semaine ISO, RFC 2822."
lang: fr
---

[English](../../tools/format-datetime-iso-8601-unix-timestamp.md)

# Convertir une date en ISO 8601 et en timestamp Unix

`format_datetime` écrit une date et une heure dans les formats utilisés par les logiciels : ISO 8601 en UTC et en heure locale, timestamp Unix en secondes et en millisecondes, date de semaine et RFC 2822. Par exemple, le 15 janvier 2027 à 9 h à Paris donne le timestamp 1800000000.

Outil `format_datetime` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `format_datetime` ?

- Préparer une date pour une API, une base de données ou un fichier de configuration.
- Obtenir un timestamp Unix à partir d'une date française.
- Écrire la date d'un en-tête d'e-mail ou d'un flux RSS.

## Comment lancer `format_datetime` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset donne le timestamp Unix du 15/01/2027 à 9h, heure de Paris
/toolset écris le 20/12/2026 à 18h30, heure de Paris, en ISO 8601 UTC
```

Ou appelez cet outil directement par son nom :

```text
/toolset format_datetime 2027-01-15T09:00:00 Europe/Paris
```

## Quels paramètres donner à `format_datetime` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `datetime` | texte | Oui | La date et l'heure au format ISO 8601, comme `2027-01-15T09:00:00`, avec `Z` ou un décalage si vous le connaissez. Une date sans heure est lue à 00:00. |
| `time_zone` | texte | Non | Le fuseau, comme `Europe/Paris`. Il est nécessaire si la valeur n'a ni `Z` ni décalage. Il ajoute aussi la forme locale à la réponse. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `format_datetime`

Vous demandez : « Donne le timestamp Unix du 15/01/2027 à 9h, heure de Paris »

Paramètres envoyés :

```json
{
  "datetime": "2027-01-15T09:00:00",
  "time_zone": "Europe/Paris"
}
```

Réponse de l'outil :

```json
{
  "operation": "format_datetime",
  "result": {
    "utc_iso": "2027-01-15T08:00:00.000Z",
    "local_iso": "2027-01-15T09:00:00+01:00",
    "unix_seconds": 1800000000,
    "unix_milliseconds": 1800000000000,
    "week_date": "2027-W02-5",
    "ordinal_date": "2027-015",
    "rfc2822": "Fri, 15 Jan 2027 08:00:00 GMT"
  },
  "assumptions": [
    "week_date and ordinal_date are those of the date in Europe/Paris."
  ]
}
```

9 h à Paris correspond à 8 h UTC, soit 1800000000 secondes depuis le 1er janvier 1970. C'est un vendredi de la semaine 2 de 2027.

## À savoir

- La date de semaine et le jour de l'année sont ceux du fuseau donné, ou de l'UTC sans fuseau.
- La forme RFC 2822 est toujours écrite en GMT, même quand vous donnez un fuseau.
- Si la valeur porte déjà un décalage, c'est lui qui fixe l'instant, et non `time_zone`.

## Questions fréquentes

### Que veut dire le Z à la fin d'une date ISO 8601 ?

Le Z signifie que l'heure est en UTC. `2027-01-15T08:00:00Z` et `2027-01-15T09:00:00+01:00` désignent le même instant : la première forme est en UTC, la seconde en heure de Paris en hiver.

### Comment lire une date comme 2027-W02-5 ?

C'est une date de semaine ISO : l'année 2027, la semaine 2, le jour 5, c'est-à-dire vendredi. Elle désigne le 15 janvier 2027.

## Outils proches

- [Convertir un timestamp Unix en date lisible](unix-timestamp-to-date-lire-heure-unix.md) : `unix_timestamp_to_date`
- [Trouver le numéro de semaine d'une date (norme ISO)](iso-week-info-numero-semaine-trimestre.md) : `iso_week_info`
- [Convertir une heure entre deux fuseaux horaires](convert-time-zone-convertir-decalage-horaire.md) : `convert_time_zone`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
