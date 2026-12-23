---
title: "Lancer des dés : d20, 2d6, 3d8+4 pour le jeu de rôle"
description: "Lance de 1 à 200 dés de 2 à 10 000 faces avec la notation du jeu de rôle. Vous voyez chaque dé, le bonus, le total et les valeurs extrêmes."
lang: fr
---

[English](../../tools/roll-dice-tabletop-rpg-notation-bonus.md)

# Lancer des dés : d20, 2d6, 3d8+4 pour le jeu de rôle

`roll_dice` lance des dés à partir d'une notation de jeu de rôle comme d20, 2d6 ou 3d6+2. Pour 3d6+2, il lance trois dés à six faces, ajoute 2 et donne un total entre 5 et 20. La réponse montre chaque dé, le bonus, le total et les limites possibles.

Outil `roll_dice` de [Toolset](../toolset.md), famille [Tirages et identifiants](../toolset.md#tirages-et-identifiants). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `roll_dice` ?

- Jouer à un jeu de rôle sans avoir de dés sous la main.
- Lancer un grand nombre de dés d'un coup, par exemple 10d6 de dégâts.
- Illustrer les probabilités avec un d100 ou un dé d'un nombre de faces inhabituel.

## Comment lancer `roll_dice` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset lance 3d6+2
/toolset lance un d20 avec un bonus de 5
/toolset fais un jet de pourcentage, d100
```

Ou appelez cet outil directement par son nom :

```text
/toolset roll_dice 3d6+2
```

## Quels paramètres donner à `roll_dice` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `notation` | texte | Oui | Le nombre de dés, la lettre d, le nombre de faces, puis un bonus ou un malus facultatif. Exemples : `d20`, `2d6`, `3d8+4`, `1d20-1`. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `roll_dice`

Vous demandez : « Lance 3d6+2 »

Paramètres envoyés :

```json
{
  "notation": "3d6+2"
}
```

Réponse de l'outil :

```json
{
  "operation": "roll_dice",
  "result": {
    "notation": "3d6+2",
    "rolls": [
      1,
      6,
      6
    ],
    "modifier": 2,
    "total": 15,
    "lowest_possible": 5,
    "highest_possible": 20
  }
}
```

Dans cet essai, les dés donnent 1, 6 et 6, soit 13, puis 15 avec le bonus. Un nouvel appel donne un autre lancer.

## À savoir

- Un appel accepte un seul groupe de dés. Pour 2d6+1d4, Claude fait deux lancers et additionne.
- Les notations d'avantage, de relance ou de dé gardé, comme 2d20kh1, ne sont pas reconnues.
- Un lancer compte de 1 à 200 dés, de 2 à 10 000 faces.

## Questions fréquentes

### Que veut dire 3d6+2 ?

Cela veut dire : lancez trois dés à six faces, faites la somme, puis ajoutez 2. Le résultat va de 5 (trois 1) à 20 (trois 6). Sans nombre devant le d, comme d20, on lance un seul dé.

### Comment lancer un d20 avec avantage ?

Lancez `2d20` et gardez le plus grand des deux nombres de `rolls`, sans regarder le total. Avec un désavantage, gardez le plus petit. Ajoutez ensuite votre bonus à la main ou demandez-le à Claude.

### Quelle est la moyenne de 2d6 ?

La moyenne est 7, car un dé à six faces donne 3,5 en moyenne. C'est aussi le total le plus fréquent : 6 combinaisons sur 36 donnent 7.

## Outils proches

- [Générateur de nombres aléatoires entre deux bornes](random-numbers-tirer-nombres-hasard.md) : `random_numbers`
- [Tirage au sort dans une liste de noms, ou liste mélangée](pick-items-tirage-au-sort-liste.md) : `pick_items`
- [Calculer moyenne, médiane, écart-type et quartiles d'une série](statistics-moyenne-mediane-ecart-type.md) : `statistics`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
