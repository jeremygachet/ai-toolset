---
title: "Calculer le PGCD et le PPCM de deux nombres ou plus"
description: "Trouvez le plus grand diviseur commun et le plus petit multiple commun de 2 à 100 nombres entiers, et sachez s'ils sont premiers entre eux."
lang: fr
---

[English](../../tools/gcd-lcm-greatest-common-divisor-multiple.md)

# Calculer le PGCD et le PPCM de deux nombres ou plus

`gcd_lcm` calcule le PGCD, le plus grand diviseur commun, et le PPCM, le plus petit multiple commun, d'une liste de nombres entiers. Par exemple, pour 48 et 180, le PGCD est 12 et le PPCM est 720. L'outil dit aussi si les nombres sont premiers entre eux, donc si leur PGCD est 1.

Outil `gcd_lcm` de [Toolset](../toolset.md), famille [Calculs et statistiques](../toolset.md#calculs-et-statistiques). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `gcd_lcm` ?

- Découper une surface en carrés égaux, les plus grands possible et sans chute.
- Savoir quand deux tâches régulières tombent le même jour.
- Simplifier une fraction ou trouver un dénominateur commun.

## Comment lancer `gcd_lcm` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset quel est le PGCD et le PPCM de 126 et 90 ?
/toolset trouve le PPCM de 8, 12 et 20
```

Ou appelez cet outil directement par son nom :

```text
/toolset gcd_lcm 48 180
```

## Quels paramètres donner à `gcd_lcm` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `integers` | liste : nombre entier ou texte | Oui | La liste des nombres entiers, de 2 à 100 nombres. Un nombre plus grand que 2^53 (environ 9 millions de milliards) s'écrit entre guillemets pour garder tous ses chiffres. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `gcd_lcm`

Vous demandez : « Quel est le PGCD et le PPCM de 126 et 90 ? »

Paramètres envoyés :

```json
{
  "integers": [
    126,
    90
  ]
}
```

Réponse de l'outil :

```json
{
  "operation": "gcd_lcm",
  "result": {
    "gcd": 18,
    "lcm": 630,
    "coprime": false
  }
}
```

Le plus grand nombre qui divise 126 et 90 est 18. Le plus petit nombre que l'on trouve dans les deux tables est 630. Ils ne sont pas premiers entre eux.

## À savoir

- Les nombres décimaux sont refusés. Pour 3,60 m et 2,40 m, comptez en centimètres.
- Le signe moins est ignoré. Si la liste contient 0, le PPCM est 0.

## Questions fréquentes

### Quel est le plus grand carreau carré pour une pièce de 360 cm sur 240 cm ?

Un carreau de 120 cm de côté, car 120 est le PGCD de 360 et 240. Il en faut 3 dans la longueur et 2 dans la largeur, sans coupe. Les joints ne sont pas comptés.

### Deux tâches reviennent tous les 12 et 18 jours : quand tombent-elles ensemble ?

Tous les 36 jours, car 36 est le PPCM de 12 et 18, si elles ont commencé le même jour.

### Que veut dire « premiers entre eux » ?

Deux nombres sont premiers entre eux quand leur seul diviseur commun est 1. C'est le cas de 9 et 16, même si aucun des deux n'est un nombre premier.

## Outils proches

- [Nombre premier ou non ? Décomposer en facteurs premiers](check-prime-and-factor-nombre-premier-decomposition-facteurs.md) : `check_prime_and_factor`
- [Additionner, soustraire, multiplier et diviser des fractions](fraction-arithmetic-additionner-diviser-fractions.md) : `fraction_arithmetic`
- [Calculer un modulo : quotient et reste d'une division](modulo-reste-division-euclidienne.md) : `modulo`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
