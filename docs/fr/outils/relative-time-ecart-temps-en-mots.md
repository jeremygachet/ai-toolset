---
title: "Écrire un écart de temps en mots : « dans 15 jours »"
description: "Transforme l'écart entre deux moments en expression naturelle, en français ou dans une autre langue, avec la valeur exacte en secondes à côté."
lang: fr
---

[English](../../tools/relative-time-how-long-ago-phrase.md)

# Écrire un écart de temps en mots : « dans 15 jours »

`relative_time` exprime en mots l'écart entre deux moments, comme « dans 15 jours » ou « il y a 3 heures ». Entre le 20 décembre 2026 et le 4 janvier 2027, il répond « dans 15 jours ». Le texte peut être écrit dans plusieurs langues, et la réponse contient aussi l'écart exact en secondes.

Outil `relative_time` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `relative_time` ?

- Rédiger une notification, un rappel ou un suivi de ticket.
- Vérifier le texte attendu d'une interface en plusieurs langues.
- Dire simplement depuis combien de temps un document a changé.

## Comment lancer `relative_time` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset nous sommes le 20/12/2026 : dis en mots quand tombe le 04/01/2027
/toolset il est 16h30 le 18/12/2026 à Paris, exprime en français l'écart avec 14h le même jour
```

Ou appelez cet outil directement par son nom :

```text
/toolset relative_time 2027-01-04 2026-12-20 fr
```

## Quels paramètres donner à `relative_time` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `target_datetime` | texte | Oui | Le moment à décrire, au format ISO 8601 : une date seule ou une date avec heure. |
| `reference_datetime` | texte | Oui | Le moment qui compte comme « maintenant », dans le même format. |
| `language` | texte | Oui | Le code de la langue du texte, comme `fr`, `en` ou `es`. |
| `time_zone` | texte | Non | Le fuseau, comme `Europe/Paris`. Il est nécessaire si une heure n'a ni `Z` ni décalage, et refusé si les deux en ont un. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `relative_time`

Vous demandez : « Nous sommes le 20/12/2026 : dis en mots quand tombe le 04/01/2027 »

Paramètres envoyés :

```json
{
  "target_datetime": "2027-01-04",
  "reference_datetime": "2026-12-20",
  "language": "fr"
}
```

Réponse de l'outil :

```json
{
  "operation": "relative_time",
  "result": {
    "wording": "dans 15 jours",
    "direction": "future",
    "diff_seconds": 1296000,
    "breakdown": "15d"
  },
  "assumptions": [
    "Both values are dates alone, so whole days are counted, and time_zone changes nothing."
  ]
}
```

L'expression est « dans 15 jours ». L'écart exact est de 1 296 000 secondes.

## À savoir

- Le texte est arrondi à une seule unité : 2 h 30 devient « 3 heures ». Le détail est dans `breakdown`.
- À partir de 30 jours, l'outil compte des mois de 30 jours, puis des années de 365 jours.
- Il écrit toujours un nombre : « dans 1 jour », et jamais « demain ».

## Questions fréquentes

### Pourquoi 18 mois deviennent-ils « dans 2 ans » ?

Parce que l'expression ne garde qu'une unité et l'arrondit. Du 20 décembre 2026 au 20 juin 2028, il y a 548 jours, soit environ 1,5 an, arrondi à 2. Pour une durée précise, utilisez `date_difference`.

### Comment écrire « il y a 3 jours » dans une autre langue ?

Changez le code de langue. Pour le même écart de 3 jours, `fr` donne « il y a 3 jours » et `es` donne « hace 3 días ».

## Outils proches

- [Calculer le nombre de jours entre deux dates](date-difference-nombre-jours-entre-dates.md) : `date_difference`
- [Calculer la durée entre deux heures, même sur deux jours](duration-between-calculer-heures-ecoulees.md) : `duration_between`
- [Quelle heure est-il à Montréal, Tokyo ou La Réunion ?](time-in-zones-heure-actuelle-plusieurs-villes.md) : `time_in_zones`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
