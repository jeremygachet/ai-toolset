---
title: "Calculer un taux de croissance annuel moyen (TCAM)"
description: "Calcule le TCAM entre une valeur de départ et une valeur d'arrivée : taux moyen par an, croissance totale, gain et nombre d'années pour doubler."
lang: fr
---

[English](../../tools/cagr-compound-annual-growth-rate.md)

# Calculer un taux de croissance annuel moyen (TCAM)

`cagr` calcule le taux de croissance annuel moyen, ou TCAM, entre deux valeurs. C'est le taux constant qui mène de la première à la seconde en un nombre d'années donné. Par exemple, passer de 1 000 à 2 000 en 10 ans correspond à 7,177 % par an, pas à 10 %.

Outil `cagr` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `cagr` ?

- Résumer la croissance d'un chiffre d'affaires sur plusieurs années.
- Comparer deux évolutions mesurées sur des durées différentes.
- Vérifier un taux annoncé dans une étude de marché ou un plan d'activité.

## Comment lancer `cagr` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset de 50 000 à 80 000 € en 4 ans, quel taux de croissance annuel moyen ?
/toolset TCAM entre 120 000 et 180 000 clients sur 5 ans
```

Ou appelez cet outil directement par son nom :

```text
/toolset cagr 1000 2000 10
```

## Quels paramètres donner à `cagr` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `start_value` | nombre | Oui | La valeur de départ, plus grande que 0. |
| `end_value` | nombre | Oui | La valeur d'arrivée, plus grande que 0. |
| `years` | nombre | Oui | Le nombre d'années entre les deux valeurs, 200 au plus. De fin 2022 à fin 2026, il y a 4 ans, même si cela fait cinq bilans. |
| `decimals` | nombre entier | Non | Le nombre de décimales du gain, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `cagr`

Vous demandez : « Mon chiffre d'affaires est passé de 50 000 à 80 000 € en 4 ans, quel est le taux annuel moyen ? »

Paramètres envoyés :

```json
{
  "start_value": 50000,
  "end_value": 80000,
  "years": 4
}
```

Réponse de l'outil :

```json
{
  "operation": "cagr",
  "result": {
    "cagr_percent": 12.468,
    "total_growth_percent": 60,
    "gain": 30000,
    "years_to_double": 5.9
  }
}
```

La croissance totale est de 60 %, soit 12,468 % par an en moyenne. À ce rythme, le chiffre d'affaires double en 5,9 ans.

## À savoir

- Seules la première et la dernière valeur comptent : les hausses et les baisses entre les deux n'apparaissent pas.
- Les versements et les retraits faits pendant la période faussent le taux, car l'outil ne les connaît pas.
- Un taux passé ne dit pas ce que sera la suite.

## Questions fréquentes

### Pourquoi ne pas diviser la croissance totale par le nombre d'années ?

Parce que la croissance de chaque année s'ajoute à celle des années d'avant. 60 % en 4 ans ne font pas 15 % par an : à 15 %, 50 000 € deviendraient 87 450 € et non 80 000 €. Le bon taux est 12,468 %.

### Le TCAM peut-il être négatif ?

Oui, si la valeur baisse. Passer de 2 000 à 1 000 en 10 ans donne -6,697 % par an. Dans ce cas, l'outil ne donne pas de durée pour doubler.

## Outils proches

- [Calculer un taux d'évolution : hausse ou baisse en pourcentage](percentage-change-taux-evolution-hausse-baisse.md) : `percentage_change`
- [Règle de 72 : en combien d'années un capital double](doubling-time-regle-de-72-doubler-capital.md) : `doubling_time`
- [Calculer des intérêts composés, avec ou sans versement mensuel](compound-interest-calculer-interets-composes-epargne.md) : `compound_interest`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
