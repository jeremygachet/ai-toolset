---
title: "Calculer un modulo : quotient et reste d'une division"
description: "Obtenez le quotient et le reste d'une division, même avec des décimales ou des nombres négatifs, selon les conventions d'Excel, Python, JavaScript et C."
lang: fr
---

[English](../../tools/modulo-remainder-quotient-division.md)

# Calculer un modulo : quotient et reste d'une division

`modulo` fait une division et donne son quotient entier et son reste. Par exemple, 17 divisé par 5 donne 3, reste 2. L'outil dit aussi si la division tombe juste. Avec un nombre négatif, le reste dépend de la convention : pour -7 et 3, Python et Excel donnent 2, JavaScript et C donnent -1.

Outil `modulo` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `modulo` ?

- Répartir des objets dans des cartons et connaître ce qui reste.
- Savoir si un nombre est divisible par un autre.
- Comprendre pourquoi deux langages donnent un reste différent avec un nombre négatif.

## Comment lancer `modulo` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset 250 bouteilles par cartons de 12, combien en reste-t-il ?
/toolset quel est le reste de 1000 divisé par 7 ?
/toolset calcule -7 modulo 3
```

Ou appelez cet outil directement par son nom :

```text
/toolset modulo 17 5
```

## Quels paramètres donner à `modulo` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `dividend` | nombre ou texte | Oui | Le nombre à diviser. Au-delà de 2^53 (environ 9 millions de milliards), il s'écrit entre guillemets. |
| `divisor` | nombre ou texte | Oui | Le nombre par lequel on divise. Il ne peut pas être 0. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `modulo`

Vous demandez : « J'ai 250 bouteilles à mettre dans des cartons de 12, combien en reste-t-il ? »

Paramètres envoyés :

```json
{
  "dividend": 250,
  "divisor": 12
}
```

Réponse de l'outil :

```json
{
  "operation": "modulo",
  "result": {
    "quotient": 20,
    "remainder": 10,
    "divisible": false
  }
}
```

Vous remplissez 20 cartons et il reste 10 bouteilles. La division ne tombe pas juste.

## À savoir

- Quand les conventions donnent des restes différents, la réponse les contient toutes : `truncated` pour JavaScript et C, `floored` pour Excel et Python, et un reste euclidien jamais négatif.
- Le quotient est toujours entier : 7,5 divisé par 2 donne 3, reste 1,5.

## Questions fréquentes

### Combien font -7 modulo 3 ?

2 en Python et dans Excel, -1 en JavaScript et en C. Les deux sont justes : -7 = -3 × 3 + 2, et -7 = -2 × 3 - 1. Seule la façon d'arrondir le quotient change.

### Comment convertir 130 minutes en heures et minutes ?

Divisez par 60 : le quotient donne les heures et le reste donne les minutes. 130 minutes font 2 heures et 10 minutes.

### Comment savoir si un nombre est divisible par un autre ?

Il est divisible si le reste est 0. Par exemple, 144 est divisible par 12. L'outil l'indique par `true` ou `false` dans `divisible`.

## Outils proches

- [Calculer le PGCD et le PPCM de deux nombres ou plus](gcd-lcm-calculer-pgcd-ppcm.md) : `gcd_lcm`
- [Nombre premier ou non ? Décomposer en facteurs premiers](check-prime-and-factor-nombre-premier-decomposition-facteurs.md) : `check_prime_and_factor`
- [Additionner des heures et des minutes : total et décimales](add-subtract-durations-additionner-heures-minutes.md) : `add_subtract_durations`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
