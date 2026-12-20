---
title: "Générer des noms fictifs pour des tests ou des maquettes"
description: "Crée jusqu'à 100 noms de personnes inventés, avec ou sans nom de famille et pseudo, pour remplir une maquette, une démo ou des données d'essai."
lang: fr
---

[English](../../tools/random-names-fictional-people-test-data.md)

# Générer des noms fictifs pour des tests ou des maquettes

`random_names` invente des noms de personnes, comme Avery Kowalski ou Nadia Bennett, en associant au hasard un prénom et un nom de famille d'une courte liste internationale. Tu peux en demander jusqu'à 100, choisir des prénoms féminins, masculins ou neutres, et ajouter un pseudo comme @milo.gallagher486.

Outil `random_names` de [Toolset](../toolset.md), famille [Tirages et identifiants](../toolset.md#tirages-et-identifiants). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser `random_names` ?

- Remplir une maquette, une démonstration ou une capture d'écran sans montrer de vrais clients.
- Préparer des comptes fictifs pour tester un formulaire.
- Trouver vite un nom de personnage pour un exercice ou une histoire.

## Comment lancer `random_names` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

```text
/toolset invente 3 noms de personnes pour une maquette
/toolset donne-moi 5 prénoms neutres, sans nom de famille
/toolset crée 3 utilisateurs fictifs avec leur pseudo
```

Ou appelle cet outil directement par son nom :

```text
/toolset random_names 3
```

## Quels paramètres donner à `random_names` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `count` | nombre entier | Non | Le nombre de noms, de 1 à 100. Par défaut : 1. |
| `style` | `any`, `neutral`, `feminine`, `masculine` | Non | Le type de prénoms : `feminine` (féminins), `masculine` (masculins), `neutral` (neutres) ou `any` (tous). Par défaut : `any`. |
| `include_last_name` | `true` ou `false` | Non | `false` pour n'avoir que des prénoms. Par défaut : `true`. |
| `include_handle` | `true` ou `false` | Non | `true` pour ajouter un pseudo à chaque nom. Par défaut : `false`. |

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec `random_names`

Tu demandes : « Invente 3 noms de personnes pour une maquette »

Paramètres envoyés :

```json
{
  "count": 3
}
```

Réponse de l'outil :

```json
{
  "operation": "random_names",
  "result": {
    "names": [
      "Avery Kowalski",
      "Lucas Sterling",
      "Nadia Bennett"
    ]
  }
}
```

Trois noms inventés, prêts à copier. Un nouvel appel en donne d'autres.

## À savoir

- La liste est courte : 60 prénoms et 24 noms de famille. Un nom peut donc revenir dans une longue série.
- Les noms sont internationaux et ne forment pas un échantillon français.
- Un nom inventé peut être celui d'une vraie personne, et un pseudo peut déjà être pris.

## Questions fréquentes

### Comment créer des données fictives avec des noms et des e-mails ?

Demande d'abord les noms, puis demande à Claude d'écrire les adresses avec un domaine réservé aux exemples, comme `example.com`. `random_names` ne crée que des noms et des pseudos.

### Peut-on obtenir des noms français ?

Pas avec un réglage : l'outil n'a qu'une liste internationale. Pour des noms français, donne ta propre liste à `pick_items`, qui tirera dedans au hasard.

## Outils proches

- [Tirage au sort dans une liste de noms, ou liste mélangée](pick-items-tirage-au-sort-liste.md) : `pick_items`
- [Générer des UUID v4 ou v7 dans Claude Code](uuid-generer-identifiant-unique-v4-v7.md) : `uuid`
- [Générateur de nombres aléatoires entre deux bornes](random-numbers-tirer-nombres-hasard.md) : `random_numbers`

---

Toolset 0.1.0, mis à jour le 20 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-118-outils)
