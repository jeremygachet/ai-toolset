---
title: "Partager une addition en parts égales entre amis"
description: "Divise une note entre 1 et 200 personnes, avec frais, taxe ou pourboire en plus, et arrondit chaque part à 1 ou à 0,50 pour payer plus simplement."
lang: fr
---

[English](../../tools/split-bill-equal-shares-expense-splitter.md)

# Partager une addition en parts égales entre amis

`split_bill` partage une addition en parts égales et dit combien chacun doit payer. Par exemple, 126 € pour 4 personnes font 31,50 € par personne. L'outil peut ajouter des frais, une taxe ou un pourboire, et arrondir chaque part. Il signale l'écart quand les parts ne tombent pas juste.

Outil `split_bill` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `split_bill` ?

- Partager un repas, une location ou un cadeau commun.
- Ajouter des frais de livraison à une commande de groupe.
- Demander à chacun un montant rond et connaître la somme collectée.

## Comment lancer `split_bill` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset partage 126 € entre 4 personnes
/toolset 90 € de repas et 6 € de livraison à partager entre 3
/toolset partage 126 € entre 5 en arrondissant à l'euro supérieur
```

Ou appelez cet outil directement par son nom :

```text
/toolset split_bill 100 4
```

## Quels paramètres donner à `split_bill` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `subtotal` | nombre | Oui | Le montant à partager, avant les ajouts éventuels. |
| `people` | nombre entier | Oui | Le nombre de personnes, de 1 à 200. |
| `tax_percent` | nombre | Non | Une taxe à ajouter au montant, de 0 à 100. Par défaut : 0. Ne l'indiquez pas si le montant est déjà TTC. |
| `tip_percent` | nombre | Non | Un pourboire calculé sur le montant hors taxe, de 0 à 200. Par défaut : 0. |
| `extra_fee` | nombre | Non | Des frais pour toute l'addition, en montant, par exemple une livraison. |
| `round_per_person` | `none`, `up_to_whole`, `up_to_half` | Non | L'arrondi de chaque part : `none` sans arrondi, `up_to_whole` au montant entier supérieur, `up_to_half` au demi supérieur (33,33 devient 33,50). Par défaut : `none`. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `split_bill`

Vous demandez : « Partage 126 € entre 5 personnes, en arrondissant à l'euro supérieur. »

Paramètres envoyés :

```json
{
  "subtotal": 126,
  "people": 5,
  "round_per_person": "up_to_whole"
}
```

Réponse de l'outil :

```json
{
  "operation": "split_bill",
  "result": {
    "total": 126,
    "per_person": 26,
    "collected": 130,
    "rounding": 4
  },
  "warnings": [
    "5 equal shares come to 4 more than the total."
  ]
}
```

Chacun donne 26 €. Vous collectez 130 €, soit 4 € de plus que l'addition.

## À savoir

- Toutes les parts sont égales : l'outil ne compte pas ce que chacun a commandé.
- La taxe et le pourboire s'ajoutent au montant donné. Ne les indiquez pas s'ils sont déjà dans l'addition.

## Questions fréquentes

### Pourquoi 100 € partagés en 3 ne tombent-ils pas juste ?

Parce que 100 / 3 n'a pas de valeur exacte au centime. Trois parts de 33,33 € font 99,99 €, et l'outil signale le centime qui manque. Une personne paie alors 33,34 €.

### Comment partager une dépense en parts inégales ?

Utilisez `simplify_or_split_ratio` pour deux personnes : 1 500 € dans un rapport 2:3 donnent 600 € et 900 €. `split_bill` fait seulement des parts égales.

## Outils proches

- [Calculer un pourboire et la part de chacun au restaurant](tip-calculer-pourboire-par-personne.md) : `tip`
- [Simplifier un rapport et partager un montant selon ce rapport](simplify-or-split-ratio-simplifier-rapport-partager-total.md) : `simplify_or_split_ratio`
- [Calculer le coût en carburant d'un trajet en voiture](fuel-cost-cout-carburant-trajet-voiture.md) : `fuel_cost`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
