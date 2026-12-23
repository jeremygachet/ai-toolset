---
title: "Calculer une puissance exacte, comme 2 puissance 64"
description: "Élevez un nombre à une puissance positive, négative ou décimale et gardez tous les chiffres quand c'est possible : 2^64 donne 18446744073709551616."
lang: fr
---

[English](../../tools/power-exponent-calculator-exact-digits.md)

# Calculer une puissance exacte, comme 2 puissance 64

`power` élève un nombre à une puissance. Il garde tous les chiffres du résultat quand c'est possible : 2 puissance 64 donne 18 446 744 073 709 551 616, sans arrondi. L'exposant peut être négatif ou décimal : 2 puissance -3 donne 0,125, et 9 puissance 0,5 donne 3, la racine carrée de 9.

Outil `power` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `power` ?

- Connaître le nombre de valeurs possibles d'une clé ou d'un identifiant de n bits.
- Calculer un coefficient sur plusieurs périodes, comme 1,05 puissance 10.
- Vérifier un exercice sur les exposants négatifs ou décimaux.

## Comment lancer `power` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset combien fait 2 puissance 64 ?
/toolset calcule 1,5 puissance 3
/toolset combien fait 10 puissance -3 ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset power 2 10
```

## Quels paramètres donner à `power` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `base` | nombre | Oui | Le nombre à élever à une puissance. |
| `exponent` | nombre | Oui | L'exposant : entier, négatif ou décimal. Un exposant de 0,5 donne la racine carrée. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `power`

Vous demandez : « Combien de valeurs différentes avec 64 bits ? »

Paramètres envoyés :

```json
{
  "base": 2,
  "exponent": 64
}
```

Réponse de l'outil :

```json
{
  "operation": "power",
  "result": {
    "value": "18446744073709551616"
  }
}
```

64 bits permettent 18 446 744 073 709 551 616 valeurs. Le nombre est entre guillemets pour garder tous ses chiffres.

## À savoir

- Un nombre négatif avec un exposant décimal est refusé. Pour une racine cubique, `evaluate_expression` accepte `cbrt(-8)`, qui donne -2.
- Au-delà d'environ 1,8 × 10^308, l'outil refuse le calcul au lieu de donner un résultat infini.
- Une racine qui ne tombe pas juste est arrondie à 15 chiffres.

## Questions fréquentes

### Que vaut un nombre à la puissance 0 ?

1 : par exemple, 5 puissance 0 donne 1. Pour 0 puissance 0, l'outil donne aussi 1, une convention courante que tous les cours ne suivent pas.

### Que veut dire une puissance négative ?

C'est l'inverse de la puissance positive. 2 puissance -3 vaut 1 divisé par 2 puissance 3, soit 1/8 ou 0,125.

## Outils proches

- [Calculer un logarithme : log, ln ou base 2](logarithm-calculer-log-ln-log2.md) : `logarithm`
- [Calculer une formule : puissances, racines, sinus, logarithmes](evaluate-expression-calculer-formule-mathematique.md) : `evaluate_expression`
- [Calculer des intérêts composés, avec ou sans versement mensuel](compound-interest-calculer-interets-composes-epargne.md) : `compound_interest`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
