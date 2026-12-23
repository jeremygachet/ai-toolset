---
title: "Additionner, soustraire, multiplier et diviser des fractions"
description: "Calculez avec deux fractions, nombres mixtes ou décimaux : résultat simplifié, nombre mixte et valeur décimale. Exemple : 1/2 + 1/3 = 5/6."
lang: fr
---

[English](../../tools/fraction-arithmetic-add-subtract-multiply-divide-calculator.md)

# Additionner, soustraire, multiplier et diviser des fractions

`fraction_arithmetic` additionne, soustrait, multiplie ou divise deux fractions et simplifie le résultat. Par exemple, 1/2 + 1/3 = 5/6, soit environ 0,833. L'outil accepte aussi les nombres mixtes, comme 1 1/2, et les décimaux, comme 0.75. Quand le résultat dépasse 1, il le donne aussi en nombre mixte.

Outil `fraction_arithmetic` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `fraction_arithmetic` ?

- Vérifier un exercice de fractions et la simplification du résultat.
- Additionner des mesures en fractions de pouce, comme 2 1/4 et 2/3.
- Transformer un nombre décimal en fraction simplifiée.

## Comment lancer `fraction_arithmetic` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset combien font 3/4 + 2/3 ?
/toolset divise 3/4 par 1/8
/toolset combien font 2 1/4 - 2/3 ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset fraction_arithmetic 1/2 + 1/3
```

## Quels paramètres donner à `fraction_arithmetic` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `left` | texte | Oui | Le premier nombre : une fraction (`1/2`), un nombre mixte avec une espace (`1 1/2`) ou un décimal avec un point (`0.75`). |
| `operator` | `+`, `-`, `*`, `/` | Oui | L'opération : `+` additionne, `-` soustrait, `*` multiplie, `/` divise. |
| `right` | texte | Oui | Le second nombre, écrit comme le premier. Il ne peut pas être 0 dans une division. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `fraction_arithmetic`

Vous demandez : « Combien font 3/4 + 2/3 ? »

Paramètres envoyés :

```json
{
  "left": "3/4",
  "operator": "+",
  "right": "2/3"
}
```

Réponse de l'outil :

```json
{
  "operation": "fraction_arithmetic",
  "result": {
    "fraction": "17/12",
    "mixed_number": "1 5/12",
    "decimal": 1.41666666666667
  }
}
```

La somme est 17/12, c'est-à-dire 1 unité et 5/12, soit environ 1,417.

## À savoir

- Un calcul porte sur deux nombres. Pour une suite d'opérations, Claude appelle l'outil plusieurs fois.
- La fraction est exacte. La valeur décimale est arrondie à 15 chiffres quand elle ne se termine pas, comme 5/6.

## Questions fréquentes

### Comment diviser par une fraction ?

Multipliez par la fraction retournée. 3/4 ÷ 1/8 devient 3/4 × 8/1, soit 6 : il y a six huitièmes dans trois quarts.

### Comment écrire 0,375 en fraction ?

0,375 vaut 375/1000, que l'on simplifie en 3/8. Avec l'outil, ajoutez 0 à 0,375 : le résultat est donné en fraction simplifiée.

## Outils proches

- [Calculer le PGCD et le PPCM de deux nombres ou plus](gcd-lcm-calculer-pgcd-ppcm.md) : `gcd_lcm`
- [Calculer une formule : puissances, racines, sinus, logarithmes](evaluate-expression-calculer-formule-mathematique.md) : `evaluate_expression`
- [Faire une règle de trois : trouver la valeur qui manque](solve-proportion-regle-de-trois.md) : `solve_proportion`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
