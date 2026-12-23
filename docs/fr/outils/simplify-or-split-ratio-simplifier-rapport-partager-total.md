---
title: "Simplifier un rapport et partager un montant selon ce rapport"
description: "Réduisez un rapport comme 12:18 à 2:3, puis partagez une somme, un volume ou un temps en deux parts qui respectent ces proportions."
lang: fr
---

[English](../../tools/simplify-or-split-ratio-reduce-and-divide-amount.md)

# Simplifier un rapport et partager un montant selon ce rapport

`simplify_or_split_ratio` simplifie un rapport entre deux nombres et peut partager un total dans ces proportions. Par exemple, 4:6 se simplifie en 2:3, soit 40 % et 60 %. Avec un total de 100, les deux parts sont 40 et 60. L'outil accepte les décimales : 1,5:2 devient 3:4.

Outil `simplify_or_split_ratio` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `simplify_or_split_ratio` ?

- Répartir une dépense entre deux personnes selon leurs revenus.
- Préparer un mélange, par exemple un produit concentré à diluer.
- Exprimer clairement un rapport entre deux quantités, comme 150 ventes pour 100 retours.

## Comment lancer `simplify_or_split_ratio` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset simplifie le rapport 12:18
/toolset partage 1 500 € selon un rapport 2:3
```

Ou appelez cet outil directement par son nom :

```text
/toolset simplify_or_split_ratio 4 6 100
```

## Quels paramètres donner à `simplify_or_split_ratio` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `a` | nombre | Oui | Le premier nombre du rapport, plus grand que 0. |
| `b` | nombre | Oui | Le second nombre du rapport, plus grand que 0. |
| `total_to_split` | nombre | Non | Le total à partager selon le rapport. Sans lui, l'outil simplifie seulement. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `simplify_or_split_ratio`

Vous demandez : « Partage 1 500 € entre deux associés selon un rapport 2:3. »

Paramètres envoyés :

```json
{
  "a": 2,
  "b": 3,
  "total_to_split": 1500
}
```

Réponse de l'outil :

```json
{
  "operation": "simplify_or_split_ratio",
  "result": {
    "ratio": "2 : 3",
    "a_divided_by_b": 0.666666666666667,
    "percent_a": 40,
    "percent_b": 60,
    "share_a": 600,
    "share_b": 900
  },
  "assumptions": [
    "The shares are not rounded to cents or whole units."
  ]
}
```

Le premier associé reçoit 600 € (40 %) et le second 900 € (60 %).

## À savoir

- Le partage se fait en deux parts seulement.
- Les parts ne sont pas arrondies : 100 partagé en 1:2 donne 33,3333333333333 et 66,6666666666667. Arrondissez vous-même aux centimes.

## Questions fréquentes

### Comment préparer une dilution 1:4 ?

Mélangez 1 part de produit et 4 parts d'eau, soit 5 parts en tout. Pour 5 litres de mélange, il faut 1 litre de produit et 4 litres d'eau. Vérifiez l'étiquette : certaines notices écrivent 1:4 pour 1 part sur un total de 4.

### Le rapport 2:3 veut-il dire deux tiers ?

Non, pas du total. Dans un rapport 2:3, la première part est deux cinquièmes du total, soit 40 %. Deux tiers est la taille de la première part par rapport à la seconde.

## Outils proches

- [Faire une règle de trois : trouver la valeur qui manque](solve-proportion-regle-de-trois.md) : `solve_proportion`
- [Calculer un pourcentage, une part ou le total d'origine](percentage-calculer-pourcentage-montant-total.md) : `percentage`
- [Partager une addition en parts égales entre amis](split-bill-partager-addition-parts-egales.md) : `split_bill`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
