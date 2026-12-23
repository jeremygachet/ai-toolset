---
title: "Faire une règle de trois : trouver la valeur qui manque"
description: "Résolvez une règle de trois a/b = c/d : recette pour 6 personnes, prix proportionnel ou échelle d'un plan. Donnez trois valeurs, l'outil trouve la quatrième."
lang: fr
---

[English](../../tools/solve-proportion-rule-of-three-calculator.md)

# Faire une règle de trois : trouver la valeur qui manque

`solve_proportion` fait une règle de trois : il trouve la valeur qui manque dans l'égalité a/b = c/d à partir des trois autres. Par exemple, si une recette pour 4 personnes demande 300 g de farine, il en faut 450 g pour 6 personnes. La réponse montre l'égalité complète, ce qui permet de vérifier l'ordre des valeurs.

Outil `solve_proportion` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `solve_proportion` ?

- Adapter les quantités d'une recette ou d'une commande.
- Calculer un prix proportionnel à une quantité, un poids ou une durée.
- Passer d'une distance mesurée sur un plan à la distance réelle.

## Comment lancer `solve_proportion` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset 300 g de farine pour 4 personnes, combien pour 6 ?
/toolset 3 mètres de tissu coûtent 7,50 €, combien coûtent 5 mètres ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset solve_proportion d 4 300 6
```

## Quels paramètres donner à `solve_proportion` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `solve_for` | `a`, `b`, `c`, `d` | Oui | La valeur à trouver : `a`, `b`, `c` ou `d`. Ne donnez pas cette valeur, donnez les trois autres. |
| `a` | nombre | Non | Le haut de la première fraction, par exemple 4 personnes. |
| `b` | nombre | Non | Le bas de la première fraction, par exemple 300 g. |
| `c` | nombre | Non | Le haut de la seconde fraction, dans la même unité que `a`. |
| `d` | nombre | Non | Le bas de la seconde fraction, dans la même unité que `b`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `solve_proportion`

Vous demandez : « Il faut 300 g de farine pour 4 personnes, combien pour 6 ? »

Paramètres envoyés :

```json
{
  "solve_for": "d",
  "a": 4,
  "b": 300,
  "c": 6
}
```

Réponse de l'outil :

```json
{
  "operation": "solve_proportion",
  "result": {
    "d": 450,
    "equation": "4 / 300 = 6 / 450"
  }
}
```

Il faut 450 g de farine pour 6 personnes. L'égalité se lit : 4 personnes pour 300 g, comme 6 personnes pour 450 g.

## À savoir

- Le calcul vaut seulement si les deux grandeurs sont proportionnelles : le double de l'une donne le double de l'autre.
- Gardez la même unité des deux côtés : des grammes avec des grammes, des euros avec des euros.
- Aucune valeur placée en bas d'une fraction ne peut être 0.

## Questions fréquentes

### Quelle est la formule de la règle de trois ?

Multipliez en croix, puis divisez : si a/b = c/d, alors d = b × c / a. Pour la farine, 300 × 6 / 4 = 450.

### Comment calculer une distance réelle avec l'échelle d'une carte ?

Multipliez la distance sur la carte par l'échelle. Au 1/25 000, 8 cm sur la carte font 200 000 cm, soit 2 km sur le terrain.

### La règle de trois s'applique-t-elle si plus de personnes finissent plus vite ?

Non, car c'est une proportion inverse. Si 4 personnes mettent 6 jours, calculez d'abord le travail total, 24 jours, puis divisez : 3 personnes mettent 8 jours.

## Outils proches

- [Simplifier un rapport et partager un montant selon ce rapport](simplify-or-split-ratio-simplifier-rapport-partager-total.md) : `simplify_or_split_ratio`
- [Calculer un pourcentage, une part ou le total d'origine](percentage-calculer-pourcentage-montant-total.md) : `percentage`
- [Comparer des prix au kilo, au litre ou à l'unité](compare-unit-prices-comparer-prix-kilo-litre.md) : `compare_unit_prices`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
