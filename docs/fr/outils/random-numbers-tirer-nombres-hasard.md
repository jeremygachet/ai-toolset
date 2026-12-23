---
title: "Générateur de nombres aléatoires entre deux bornes"
description: "Tire de 1 à 500 nombres au hasard entre un minimum et un maximum, entiers ou décimaux, avec ou sans doublon, triés si vous le voulez."
lang: fr
---

[English](../../tools/random-numbers-draw-values-range-unique.md)

# Générateur de nombres aléatoires entre deux bornes

`random_numbers` tire des nombres au hasard entre un minimum et un maximum, les deux compris. Vous choisissez la quantité, jusqu'à 500, le nombre de décimales, le tri et l'absence de doublon. Par exemple, il peut désigner 5 dossiers à contrôler parmi 200. Les nombres viennent d'un générateur aléatoire de l'ordinateur, pas du modèle.

Outil `random_numbers` de [Toolset](../toolset.md), famille [Tirages et identifiants](../toolset.md#tirages-et-identifiants). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `random_numbers` ?

- Choisir un échantillon de dossiers, de factures ou de lignes à vérifier.
- Tirer des numéros gagnants sans doublon pour une tombola.
- Créer des valeurs d'essai pour un tableau ou un programme.

## Comment lancer `random_numbers` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset tire 5 nombres différents entre 1 et 200, triés
/toolset donne-moi un nombre au hasard entre 1 et 100
/toolset tire 4 nombres à 2 décimales entre 0 et 1
```

Ou appelez cet outil directement par son nom :

```text
/toolset random_numbers 1 200 count=5 unique=true sort=asc
```

## Quels paramètres donner à `random_numbers` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `min` | nombre | Oui | Le plus petit nombre possible. Il peut sortir. |
| `max` | nombre | Oui | Le plus grand nombre possible. Il peut sortir. |
| `count` | nombre entier | Non | La quantité de nombres, de 1 à 500. Par défaut : 1. |
| `decimals` | nombre entier | Non | Le nombre de décimales, de 0 à 6. Par défaut : 0, donc des nombres entiers. |
| `unique` | `true` ou `false` | Non | `true` pour ne jamais tirer deux fois le même nombre. Par défaut : `false`. |
| `sort` | `none`, `asc`, `desc` | Non | L'ordre de la liste : `none` pour l'ordre du tirage, `asc` du plus petit au plus grand, `desc` du plus grand au plus petit. Par défaut : `none`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `random_numbers`

Vous demandez : « Tire 5 nombres différents entre 1 et 200, triés »

Paramètres envoyés :

```json
{
  "min": 1,
  "max": 200,
  "count": 5,
  "unique": true,
  "sort": "asc"
}
```

Réponse de l'outil :

```json
{
  "operation": "random_numbers",
  "result": {
    "numbers": [
      33,
      76,
      79,
      125,
      194
    ]
  }
}
```

Dans cet essai, les nombres 33, 76, 79, 125 et 194 sortent. Un nouvel appel donne d'autres nombres.

## À savoir

- Un tirage ne peut pas être rejoué : il n'y a pas de graine à donner. Gardez la réponse si vous devez la justifier.
- Avec `unique`, la quantité demandée ne peut pas dépasser le nombre de valeurs possibles.
- Si une borne a des décimales, `decimals` doit en prévoir au moins autant.

## Questions fréquentes

### Comment tirer des numéros au hasard sans doublon ?

Demandez des nombres « différents » : Claude met `unique` à `true`. Si la demande est impossible, comme 11 nombres différents entre 1 et 10, l'outil refuse au lieu de répéter une valeur.

### Pourquoi ne pas demander directement un nombre au hasard à une IA ?

Parce qu'un modèle de langage écrit un nombre plausible, sans faire de vrai tirage : certaines valeurs peuvent revenir plus souvent. Ici, un programme tire le nombre, et chaque valeur a la même chance.

## Outils proches

- [Tirage au sort dans une liste de noms, ou liste mélangée](pick-items-tirage-au-sort-liste.md) : `pick_items`
- [Lancer des dés : d20, 2d6, 3d8+4 pour le jeu de rôle](roll-dice-lancer-des-jeu-de-role.md) : `roll_dice`
- [Calculer moyenne, médiane, écart-type et quartiles d'une série](statistics-moyenne-mediane-ecart-type.md) : `statistics`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
