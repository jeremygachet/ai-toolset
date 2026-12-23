---
title: "Résoudre une équation du second degré avec le discriminant"
description: "Résolvez ax² + bx + c = 0 : discriminant, racines réelles ou complexes et sommet de la parabole. Exemple : x² - 3x + 2 = 0 a pour solutions 1 et 2."
lang: fr
---

[English](../../tools/solve-quadratic-discriminant-roots-calculator.md)

# Résoudre une équation du second degré avec le discriminant

`solve_quadratic` résout une équation du second degré de la forme ax² + bx + c = 0. Il donne le discriminant, les solutions et le sommet de la parabole. Par exemple, x² - 3x + 2 = 0 a deux solutions, 2 et 1, et son discriminant vaut 1. S'il n'y a pas de solution réelle, l'outil donne les solutions complexes.

Outil `solve_quadratic` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `solve_quadratic` ?

- Vérifier les solutions d'un exercice de mathématiques.
- Trouver le sommet d'une parabole, donc le maximum ou le minimum d'une fonction.
- Calculer à quel moment une trajectoire ou un coût atteint une valeur.

## Comment lancer `solve_quadratic` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset résous 2x² - 4x - 6 = 0
/toolset quelles sont les solutions de x² + 2x + 5 = 0 ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset solve_quadratic 1 -3 2
```

## Quels paramètres donner à `solve_quadratic` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `a` | nombre | Oui | Le nombre devant x². S'il vaut 0, l'outil résout l'équation du premier degré bx + c = 0. |
| `b` | nombre | Oui | Le nombre devant x, avec son signe. |
| `c` | nombre | Oui | Le nombre seul, avec son signe. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `solve_quadratic`

Vous demandez : « Résous 2x² - 4x - 6 = 0. »

Paramètres envoyés :

```json
{
  "a": 2,
  "b": -4,
  "c": -6
}
```

Réponse de l'outil :

```json
{
  "operation": "solve_quadratic",
  "result": {
    "kind": "two real roots",
    "roots": [
      3,
      -1
    ],
    "discriminant": 64,
    "vertex": {
      "x": 1,
      "y": -8
    }
  },
  "assumptions": [
    "The equation is ax^2 + bx + c = 0."
  ]
}
```

L'équation a deux solutions : 3 et -1. La parabole est au plus bas en x = 1, où elle vaut -8.

## À savoir

- Mettez d'abord tout du même côté : 2x² = 4x + 6 devient 2x² - 4x - 6 = 0.
- Les solutions sont des nombres décimaux : la racine de 2 s'affiche 1,4142135623731, pas √2.

## Questions fréquentes

### Que veut dire un discriminant négatif ?

L'équation n'a pas de solution réelle : la parabole ne coupe pas l'axe des x. Pour x² + 2x + 5 = 0, le discriminant est -16 et les deux solutions complexes sont -1 + 2i et -1 - 2i.

### Quelle est la formule du discriminant ?

Δ = b² - 4ac. S'il est positif, il y a deux solutions, (-b + √Δ) / 2a et (-b - √Δ) / 2a. S'il est nul, il y en a une seule, -b / 2a : c'est le cas de x² - 6x + 9 = 0, dont la solution est 3.

## Outils proches

- [Calculer une formule : puissances, racines, sinus, logarithmes](evaluate-expression-calculer-formule-mathematique.md) : `evaluate_expression`
- [Calculer une puissance exacte, comme 2 puissance 64](power-calculer-puissance-exposant.md) : `power`
- [Faire une règle de trois : trouver la valeur qui manque](solve-proportion-regle-de-trois.md) : `solve_proportion`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
