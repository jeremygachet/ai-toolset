---
title: "Convertir un timestamp Unix en date lisible"
description: "Transforme une heure Unix en secondes, millisecondes, microsecondes ou nanosecondes en date UTC, sans perdre de chiffres et sans confondre les unités."
lang: fr
---

[English](../../tools/unix-timestamp-to-date-epoch-seconds-milliseconds-converter.md)

# Convertir un timestamp Unix en date lisible

`unix_timestamp_to_date` transforme une heure Unix, c'est-à-dire un nombre de secondes depuis le 1er janvier 1970, en date lisible. Par exemple, 1800000000 correspond au 15 janvier 2027 à 8 h UTC. L'outil accepte aussi les millisecondes, les microsecondes et les nanosecondes, et garde tous les chiffres de la fraction.

Outil `unix_timestamp_to_date` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `unix_timestamp_to_date` ?

- Lire la date d'une ligne de journal, d'une réponse d'API ou d'un champ de base de données.
- Vérifier une date d'expiration écrite en chiffres.
- Trouver si une valeur est en secondes ou en millisecondes.

## Comment lancer `unix_timestamp_to_date` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset à quelle date correspond le timestamp 1800000000 en secondes ?
/toolset convertis le timestamp 1800000000123 en millisecondes en date
```

Ou appelez cet outil directement par son nom :

```text
/toolset unix_timestamp_to_date 1800000000 seconds
```

## Quels paramètres donner à `unix_timestamp_to_date` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `timestamp` | texte | Oui | L'heure Unix, écrite en chiffres entre guillemets, avec un signe moins pour une date avant 1970. |
| `unit` | `seconds`, `milliseconds`, `microseconds`, `nanoseconds` | Oui | L'unité du nombre : `seconds` (secondes), `milliseconds` (millisecondes), `microseconds` (microsecondes) ou `nanoseconds` (nanosecondes). |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `unix_timestamp_to_date`

Vous demandez : « À quelle date correspond le timestamp 1800000000 en secondes ? »

Paramètres envoyés :

```json
{
  "timestamp": "1800000000",
  "unit": "seconds"
}
```

Réponse de l'outil :

```json
{
  "operation": "unix_timestamp_to_date",
  "result": {
    "utc_iso": "2027-01-15T08:00:00.000Z",
    "unix_seconds": 1800000000
  }
}
```

C'est le 15 janvier 2027 à 8 h UTC, donc 9 h à Paris.

## À savoir

- La date est donnée en UTC. Pour l'heure de Paris, enchaînez avec `convert_time_zone`.
- Les nombres à virgule sont refusés : utilisez une unité plus fine pour garder les fractions de seconde.
- Une mauvaise unité qui donne une date possible n'est pas détectée. Vérifiez que l'année obtenue a du sens.

## Questions fréquentes

### Mon timestamp est-il en secondes ou en millisecondes ?

Comptez les chiffres : une date actuelle a 10 chiffres en secondes et 13 en millisecondes. Si 13 chiffres sont lus comme des secondes, l'outil refuse et indique la date que donneraient les autres unités.

### Qu'est-ce que le bug de l'an 2038 ?

C'est la limite des heures Unix rangées dans un nombre de 32 bits avec signe. La plus grande valeur, 2147483647, correspond au 19 janvier 2038 à 3 h 14 min 7 s UTC. Au-delà, ces anciens systèmes ne peuvent plus représenter la date.

## Outils proches

- [Convertir une date en ISO 8601 et en timestamp Unix](format-datetime-date-iso-8601-heure-unix.md) : `format_datetime`
- [Convertir une heure entre deux fuseaux horaires](convert-time-zone-convertir-decalage-horaire.md) : `convert_time_zone`
- [Décoder un JWT : lire l'en-tête, le contenu et les dates](decode-jwt-lire-jeton-json-web-token.md) : `decode_jwt`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
