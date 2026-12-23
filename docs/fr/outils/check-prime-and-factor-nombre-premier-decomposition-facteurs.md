---
title: "Nombre premier ou non ? Décomposer en facteurs premiers"
description: "Vérifiez si un nombre entier est premier, jusqu'à 24 chiffres, et décomposez-le en facteurs premiers, avec ses diviseurs et les nombres premiers voisins."
lang: fr
---

[English](../../tools/check-prime-and-factor-divisors-factorization-calculator.md)

# Nombre premier ou non ? Décomposer en facteurs premiers

`check_prime_and_factor` dit si un nombre entier est premier et, s'il ne l'est pas, le décompose en facteurs premiers. Par exemple, 84 = 2² × 3 × 7, donc 84 n'est pas premier. L'outil donne aussi le nombre de diviseurs et les nombres premiers juste avant et juste après, pour un nombre de 24 chiffres au plus.

Outil `check_prime_and_factor` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `check_prime_and_factor` ?

- Vérifier un exercice d'arithmétique sur les facteurs premiers.
- Trouver toutes les façons de répartir un groupe en équipes égales, grâce à la liste des diviseurs.
- Choisir un nombre premier proche d'une taille donnée pour un programme.

## Comment lancer `check_prime_and_factor` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset est-ce que 97 est un nombre premier ?
/toolset décompose 360 en facteurs premiers
/toolset quel est le premier nombre premier après 1 000 000 006 ?
```

Ou appelez cet outil directement par son nom :

```text
/toolset check_prime_and_factor 84
```

## Quels paramètres donner à `check_prime_and_factor` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `integer` | nombre ou texte | Oui | Le nombre entier à étudier, de 24 chiffres au plus. Au-delà de 2^53 (environ 9 millions de milliards), il s'écrit entre guillemets. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `check_prime_and_factor`

Vous demandez : « Est-ce que 91 est un nombre premier ? »

Paramètres envoyés :

```json
{
  "integer": 91
}
```

Réponse de l'outil :

```json
{
  "operation": "check_prime_and_factor",
  "result": {
    "is_prime": false,
    "factorization": "7 × 13",
    "factors": [
      {
        "prime": 7,
        "power": 1
      },
      {
        "prime": 13,
        "power": 1
      }
    ],
    "divisor_count": 4,
    "divisors": [
      1,
      7,
      13,
      91
    ],
    "previous_prime": 89,
    "next_prime": 97
  }
}
```

Non : 91 = 7 × 13. Il a quatre diviseurs. Les nombres premiers les plus proches sont 89 et 97.

## À savoir

- La liste complète des diviseurs est donnée jusqu'à 10 000 000 et pour 128 diviseurs au plus. Au-delà, l'outil donne seulement leur nombre.
- La décomposition d'un très grand nombre peut prendre du temps, surtout s'il a deux grands facteurs.
- N'utilisez pas ces nombres pour fabriquer une clé de chiffrement : ils sont beaucoup trop petits.

## Questions fréquentes

### Est-ce que 1 est un nombre premier ?

Non. Un nombre premier a exactement deux diviseurs, 1 et lui-même, alors que 1 n'en a qu'un. Le plus petit nombre premier est 2, et c'est le seul qui soit pair.

### Comment trouver le nombre de diviseurs d'un nombre ?

Ajoutez 1 à chaque exposant de sa décomposition, puis multipliez. Pour 360 = 2³ × 3² × 5, cela donne 4 × 3 × 2 = 24 diviseurs.

## Outils proches

- [Calculer le PGCD et le PPCM de deux nombres ou plus](gcd-lcm-calculer-pgcd-ppcm.md) : `gcd_lcm`
- [Calculer un modulo : quotient et reste d'une division](modulo-reste-division-euclidienne.md) : `modulo`
- [Calculer une factorielle exacte (n!), jusqu'à 1000!](factorial-nombre-ordres-possibles.md) : `factorial`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
