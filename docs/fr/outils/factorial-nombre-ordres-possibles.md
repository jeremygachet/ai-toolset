---
title: "Calculer une factorielle exacte (n!), jusqu'à 1000!"
description: "Calculez la factorielle d'un nombre entier de 0 à 1000 avec tous ses chiffres, le nombre de chiffres et le nombre de zéros à la fin."
lang: fr
---

[English](../../tools/factorial-count-possible-orderings.md)

# Calculer une factorielle exacte (n!), jusqu'à 1000!

`factorial` calcule la factorielle d'un nombre entier, c'est-à-dire le produit de tous les entiers de 1 à ce nombre. Par exemple, 5! = 5 × 4 × 3 × 2 × 1 = 120. C'est le nombre de façons de ranger 5 objets. L'outil donne tous les chiffres, de 0! à 1000!, sans arrondi.

Outil `factorial` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `factorial` ?

- Compter les ordres possibles d'une liste de personnes, de tâches ou de produits.
- Estimer si un programme peut essayer toutes les permutations d'un problème.
- Vérifier un exercice de probabilités ou de dénombrement.

## Comment lancer `factorial` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset calcule la factorielle de 25
/toolset de combien de façons peut-on ranger 10 livres ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset factorial 20
```

## Quels paramètres donner à `factorial` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `n` | nombre entier | Oui | Le nombre entier, de 0 à 1000. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `factorial`

Vous demandez : « Calcule 25 factorielle. »

Paramètres envoyés :

```json
{
  "n": 25
}
```

Réponse de l'outil :

```json
{
  "operation": "factorial",
  "result": {
    "value": "15511210043330985984000000",
    "digits": 26,
    "trailing_zeros": 6,
    "approximately": "1.551121 × 10^25"
  }
}
```

25! a 26 chiffres et se termine par 6 zéros. Pour les grands résultats, l'outil ajoute une écriture courte : environ 1,55 × 10^25.

## À savoir

- Les nombres négatifs, décimaux ou plus grands que 1000 sont refusés.
- La factorielle compte les ordres de tous les objets. Pour choisir seulement quelques objets, utilisez `ncr(n, r)` ou `npr(n, r)` dans `evaluate_expression`.

## Questions fréquentes

### Pourquoi 0! est-il égal à 1 ?

Parce qu'il n'y a qu'une façon de ranger zéro objet : ne rien faire. Cette valeur garde aussi la règle n! = n × (n - 1)! vraie pour n = 1.

### Combien d'ordres possibles pour un jeu de 52 cartes ?

52!, soit environ 8,07 × 10^67, un nombre de 68 chiffres.

### Combien de zéros y a-t-il à la fin de 100! ?

24. L'outil donne ce nombre dans `trailing_zeros`, sans qu'il faille compter à la main.

## Outils proches

- [Calculer une formule : puissances, racines, sinus, logarithmes](evaluate-expression-calculer-formule-mathematique.md) : `evaluate_expression`
- [Calculer une puissance exacte, comme 2 puissance 64](power-calculer-puissance-exposant.md) : `power`
- [Nombre premier ou non ? Décomposer en facteurs premiers](check-prime-and-factor-nombre-premier-decomposition-facteurs.md) : `check_prime_and_factor`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
