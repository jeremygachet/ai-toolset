---
title: "Calculer la consommation et le coût d'un appareil électrique"
description: "Convertis des watts et des heures d'usage en kWh et en euros par mois et par an, avec le prix du kWh de ton contrat. Exemple : radiateur de 1 500 W."
lang: fr
---

[English](../../tools/electricity-cost-appliance-kwh-energy-usage.md)

# Calculer la consommation et le coût d'un appareil électrique

`electricity_cost` calcule la consommation d'un appareil en kWh et son coût, à partir de sa puissance, de sa durée d'usage et du prix du kWh. Par exemple, 1 000 W pendant 1 heure par jour, 30 jours par mois, font 30 kWh par mois, soit 7,50 € à 0,25 € le kWh.

Outil `electricity_cost` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `electricity_cost` ?

- Estimer le coût d'un radiateur, d'un écran ou d'un serveur.
- Comparer l'appareil actuel et un modèle qui consomme moins.
- Mesurer le coût d'un appareil qui reste branché jour et nuit.

## Comment lancer `electricity_cost` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset coût d'un radiateur de 1500 W, 2 h par jour, 30 jours par mois, à 0,25 €/kWh
/toolset combien coûte par an une box de 10 W allumée 24 h sur 24, 30 jours par mois, à 0,25 € le kWh ?
```

Ou appelle cet outil directement par son nom :

```text
/toolset electricity_cost 1000 1 30 0.25
```

## Quels paramètres donner à `electricity_cost` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `watts` | nombre | Oui | La puissance de l'appareil en watts, indiquée sur son étiquette. 1 kW fait 1000 W. |
| `hours_per_day` | nombre | Oui | Le nombre d'heures d'usage par jour, 24 au plus. Une fraction est permise : 0.5 pour 30 minutes. |
| `days_per_month` | nombre | Oui | Le nombre de jours d'usage par mois, 31 au plus. |
| `rate_per_kwh` | nombre | Oui | Le prix d'un kWh, dans ta monnaie. Il est écrit sur ta facture ou ton contrat. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `electricity_cost`

Tu demandes : « Combien coûte un radiateur de 1 500 W allumé 2 heures par jour, 30 jours par mois, à 0,25 € le kWh ? »

Paramètres envoyés :

```json
{
  "watts": 1500,
  "hours_per_day": 2,
  "days_per_month": 30,
  "rate_per_kwh": 0.25
}
```

Réponse de l'outil :

```json
{
  "operation": "electricity_cost",
  "result": {
    "kwh_per_month": 90,
    "kwh_per_year": 1080,
    "cost_per_month": 22.5,
    "cost_per_year": 270,
    "cost_per_day_of_use": 0.75
  },
  "assumptions": [
    "A year is 12 times the given month. The fixed part of the bill is not included."
  ]
}
```

Le radiateur consomme 90 kWh par mois et coûte 22,50 € par mois, soit 0,75 € par jour d'usage. Le montant par an, 270 €, suppose le même usage pendant 12 mois.

## À savoir

- Une année compte 12 fois le mois donné. Pour un chauffage utilisé 5 mois, multiplie plutôt le coût mensuel par 5.
- L'abonnement n'est pas compris, et le prix du kWh est le même à toute heure.
- Beaucoup d'appareils ne tournent pas sans arrêt à leur puissance maximale, comme un réfrigérateur : le coût réel est alors plus bas.

## Questions fréquentes

### Comment convertir des watts en kWh ?

Multiplie les watts par le nombre d'heures, puis divise par 1 000. Un appareil de 1 500 W allumé 2 heures consomme 3 kWh.

### Combien coûte un appareil de 10 W allumé en permanence ?

21,60 € par an à 0,25 € le kWh, pour 86,4 kWh. Le calcul compte 12 mois de 30 jours. Remplace 0,25 € par le prix de ton contrat.

## Outils proches

- [Calculer le coût en carburant d'un trajet en voiture](fuel-cost-cout-carburant-trajet-voiture.md) : `fuel_cost`
- [Convertir des unités : km, kg, litres, °C, Go dans Claude Code](convert-unit-convertir-unites-mesure.md) : `convert_unit`
- [Calculer un taux d'évolution : hausse ou baisse en pourcentage](percentage-change-taux-evolution-hausse-baisse.md) : `percentage_change`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
