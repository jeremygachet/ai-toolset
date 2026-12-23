---
title: "Additionner des heures et des minutes : total et décimales"
description: "Faites la somme de plusieurs durées, retirez les pauses et obtenez le total en heures, minutes, secondes et en heures décimales, même au-delà de 24 h."
lang: fr
---

[English](../../tools/add-subtract-durations-hours-minutes-total-decimal.md)

# Additionner des heures et des minutes : total et décimales

`add_subtract_durations` additionne et soustrait des durées en heures, minutes et secondes. Par exemple, 7 h 30 plus 8 h 15, moins 45 minutes de pause, donne 15 h. Le total est aussi écrit en secondes et en heures décimales. Il peut dépasser 24 heures, ce qui convient à une semaine de travail.

Outil `add_subtract_durations` de [Toolset](../toolset.md), famille [Dates, durées et fuseaux horaires](../toolset.md#dates-durées-et-fuseaux-horaires). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `add_subtract_durations` ?

- Faire le total des heures d'une semaine et retirer les pauses.
- Additionner les durées de morceaux, de vidéos ou d'épisodes.
- Passer des heures et minutes aux heures décimales pour un tableur ou une facture.

## Comment lancer `add_subtract_durations` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset additionne 7h30, 8h15, 7h45, 8h et 6h30
/toolset 7h30 plus 8h15 moins 45 minutes de pause, ça fait combien ?
/toolset convertis 7h45 en heures décimales
```

Ou appelez cet outil directement par son nom :

```text
/toolset add_subtract_durations + 07:30:00 + 08:15:00 - 00:45:00
```

## Quels paramètres donner à `add_subtract_durations` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `entries` | liste : `op` `add`, `subtract` ; `duration` texte | Oui | La liste des durées. Pour chacune, `op` vaut `add` pour ajouter ou `subtract` pour retirer, et `duration` s'écrit HH:MM:SS, comme `07:30:00`. Les heures peuvent dépasser 23. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `add_subtract_durations`

Vous demandez : « 7h30 plus 8h15 moins 45 minutes de pause, ça fait combien ? »

Paramètres envoyés :

```json
{
  "entries": [
    {
      "op": "add",
      "duration": "07:30:00"
    },
    {
      "op": "add",
      "duration": "08:15:00"
    },
    {
      "op": "subtract",
      "duration": "00:45:00"
    }
  ]
}
```

Réponse de l'outil :

```json
{
  "operation": "add_subtract_durations",
  "result": {
    "total": "15:00:00",
    "total_seconds": 54000,
    "total_hours": 15
  }
}
```

Le total est de 15 heures, soit 54 000 secondes.

## À savoir

- Les minutes et les secondes vont de 00 à 59. Pour 90 minutes, il faut `01:30:00`.
- Les fractions de seconde ne sont pas acceptées.
- Le total peut être négatif si vous retirez plus que vous n'ajoutez. Il porte alors un signe moins.

## Questions fréquentes

### Comment convertir 7 h 45 en heures décimales ?

7 h 45 vaut 7,75 heures, car 45 minutes divisées par 60 donnent 0,75. L'outil écrit cette valeur dans `total_hours`, même avec une seule durée.

### Pourquoi mon tableur affiche-t-il 14:00 au lieu de 38:00 ?

Parce qu'un format d'heure ordinaire repart à zéro après 24 heures : 38 h s'affichent alors comme 14 h. `add_subtract_durations` garde le total entier, par exemple `38:00:00` pour une semaine de cinq jours.

## Outils proches

- [Calculer la durée entre deux heures, même sur deux jours](duration-between-calculer-heures-ecoulees.md) : `duration_between`
- [Convertir des unités : km, kg, litres, °C, Go dans Claude Code](convert-unit-convertir-unites-mesure.md) : `convert_unit`
- [Calculer une moyenne pondérée avec des coefficients](weighted-average-moyenne-ponderee-notes-coefficients.md) : `weighted_average`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
