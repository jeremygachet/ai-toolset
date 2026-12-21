---
title: "Tirage au sort dans une liste de noms, ou liste mélangée"
description: "Tire au sort un ou plusieurs éléments d'une liste, ou mélange toute la liste pour fixer un ordre de passage. Chaque ligne a la même chance."
lang: fr
---

[English](../../tools/pick-items-draw-lots-shuffle-list.md)

# Tirage au sort dans une liste de noms, ou liste mélangée

`pick_items` tire au sort un ou plusieurs éléments dans une liste que tu donnes : prénoms, équipes, idées ou tâches. Avec Alice, Bruno, Chloé et David, il peut désigner une personne, ou mélanger les quatre noms pour fixer un ordre de passage. Chaque ligne de la liste a la même chance de sortir.

Outil `pick_items` de [Toolset](../toolset.md), famille [Tirages et identifiants](../toolset.md#tirages-et-identifiants). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `pick_items` ?

- Désigner qui anime la réunion ou qui commence un jeu.
- Fixer un ordre de passage au hasard pour des présentations.
- Choisir les gagnants d'un concours interne parmi les inscrits.

## Comment lancer `pick_items` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset tire au sort une personne parmi Alice, Bruno, Chloé et David
/toolset mélange cette liste pour un ordre de passage : Alice, Bruno, Chloé, David
/toolset choisis 2 gagnants différents parmi Alice, Bruno, Chloé et David
```

Ou appelle cet outil directement par son nom :

```text
/toolset pick_items Alice,Bruno,Chloé,David 1
```

## Quels paramètres donner à `pick_items` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `items` | liste : texte | Oui | La liste des éléments. Un élément vide est refusé. |
| `count` | nombre entier | Non | Le nombre d'éléments à tirer, de 1 à 200. Par défaut : 1. Donne le nombre total d'éléments pour mélanger la liste. |
| `allow_repeats` | `true` ou `false` | Non | `true` pour qu'un élément puisse sortir plusieurs fois. Par défaut : `false`. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `pick_items`

Tu demandes : « Tire au sort une personne parmi Alice, Bruno, Chloé et David »

Paramètres envoyés :

```json
{
  "items": [
    "Alice",
    "Bruno",
    "Chloé",
    "David"
  ],
  "count": 1
}
```

Réponse de l'outil :

```json
{
  "operation": "pick_items",
  "result": {
    "drawn": 1,
    "from": 4
  },
  "untrusted_content": {
    "picked": [
      "David"
    ]
  }
}
```

David a été tiré parmi les quatre noms. Un nouvel appel peut en donner un autre.

## À savoir

- Un nom écrit deux fois dans la liste a deux fois plus de chances. L'outil avertit quand c'est le cas.
- Sans répétition, tu ne peux pas tirer plus d'éléments que la liste n'en contient.
- Le tirage n'est pas enregistré. Pour un concours avec règlement, garde une trace et respecte la procédure prévue.

## Questions fréquentes

### Comment mélanger une liste de noms au hasard ?

Demande autant de noms que la liste en contient. `pick_items` les rend tous, une seule fois chacun, dans un ordre tiré au hasard.

### Comment former des équipes au hasard ?

Mélange d'abord toute la liste, puis coupe-la en groupes de la taille voulue. Pour 12 personnes et 3 équipes, les 4 premiers noms forment la première équipe, les 4 suivants la deuxième, et ainsi de suite. Claude peut faire ce découpage.

## Outils proches

- [Générateur de nombres aléatoires entre deux bornes](random-numbers-tirer-nombres-hasard.md) : `random_numbers`
- [Lancer des dés : d20, 2d6, 3d8+4 pour le jeu de rôle](roll-dice-lancer-des-jeu-de-role.md) : `roll_dice`
- [Générer des noms fictifs pour des tests ou des maquettes](random-names-noms-fictifs-personnes.md) : `random_names`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-128-outils)
