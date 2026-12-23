---
title: "Calculer une moyenne pondérée avec des coefficients"
description: "Calculez votre moyenne avec des notes et des coefficients, ou un prix moyen selon les quantités. Le poids de chaque ligne est détaillé si vous la nommez."
lang: fr
---

[English](../../tools/weighted-average-grade-coefficient-calculator.md)

# Calculer une moyenne pondérée avec des coefficients

`weighted_average` calcule une moyenne où chaque valeur compte selon son coefficient. Par exemple, 14 coefficient 4 et 11 coefficient 2 donnent une moyenne de 13, alors que la moyenne simple est 12,5. Si vous nommez les lignes, l'outil montre aussi la part de chacune dans le résultat.

Outil `weighted_average` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `weighted_average` ?

- Calculer une moyenne de trimestre, de concours ou d'examen.
- Trouver un prix moyen quand les quantités achetées sont différentes.
- Noter des fournisseurs ou des candidats avec des critères plus ou moins importants.

## Comment lancer `weighted_average` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset moyenne de 14 coefficient 4 et 11 coefficient 2
/toolset ma moyenne : maths 14 coef 4, français 11 coef 3, anglais 16 coef 2
```

Ou appelez cet outil directement par son nom :

```text
/toolset weighted_average 14 coef 4, 11 coef 2
```

## Quels paramètres donner à `weighted_average` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `items` | liste : `value` nombre ; `weight` nombre ; `label` (facultatif) texte | Oui | La liste des lignes. Pour chacune, `value` est la valeur ou la note, `weight` son coefficient (0 ou plus) et `label` un nom facultatif, qui ajoute le détail ligne par ligne. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `weighted_average`

Vous demandez : « Ma moyenne avec maths 14 coefficient 4, français 11 coefficient 3 et anglais 16 coefficient 2 ? »

Paramètres envoyés :

```json
{
  "items": [
    {
      "value": 14,
      "weight": 4,
      "label": "Maths"
    },
    {
      "value": 11,
      "weight": 3,
      "label": "Français"
    },
    {
      "value": 16,
      "weight": 2,
      "label": "Anglais"
    }
  ]
}
```

Réponse de l'outil :

```json
{
  "operation": "weighted_average",
  "result": {
    "weighted_average": 13.4444444444444,
    "unweighted_average": 13.6666666666667,
    "total_weight": 9,
    "count": 3
  },
  "untrusted_content": [
    {
      "label": "Maths",
      "value": 14,
      "weight": 4,
      "weight_percent": 44.4444444444444,
      "contribution": 6.22222222222222
    },
    {
      "label": "Français",
      "value": 11,
      "weight": 3,
      "weight_percent": 33.3333333333333,
      "contribution": 3.66666666666667
    },
    {
      "label": "Anglais",
      "value": 16,
      "weight": 2,
      "weight_percent": 22.2222222222222,
      "contribution": 3.55555555555556
    }
  ]
}
```

La moyenne est d'environ 13,44. Les maths comptent pour 44,4 % du résultat et apportent 6,22 points.

## À savoir

- La moyenne n'est pas arrondie : votre école ou votre concours peut suivre sa propre règle d'arrondi.
- Toutes les valeurs doivent être sur la même échelle. Convertissez une note sur 10 avant de la mélanger à des notes sur 20.
- Le détail est donné pour 100 lignes au plus.

## Questions fréquentes

### La somme des coefficients doit-elle faire 100 ?

Non, seules les proportions comptent. Des coefficients 4 et 2 donnent le même résultat que 40 et 20.

### Comment calculer un prix moyen avec des quantités différentes ?

Prenez les quantités comme coefficients. Pour 100 pièces à 10 € et 300 pièces à 12 €, le prix moyen est de 11,50 €, et non 11 €.

## Outils proches

- [Calculer moyenne, médiane, écart-type et quartiles d'une série](statistics-moyenne-mediane-ecart-type.md) : `statistics`
- [Calculer un pourcentage, une part ou le total d'origine](percentage-calculer-pourcentage-montant-total.md) : `percentage`
- [Comparer des prix au kilo, au litre ou à l'unité](compare-unit-prices-comparer-prix-kilo-litre.md) : `compare_unit_prices`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
