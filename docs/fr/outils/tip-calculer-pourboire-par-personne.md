---
title: "Calculer un pourboire et la part de chacun au restaurant"
description: "Calcule le pourboire, le total et la part par personne, avec un arrondi à l'euro et une taxe en plus pour les additions américaines affichées hors taxe."
lang: fr
---

[English](../../tools/tip-gratuity-calculator-restaurant-bill.md)

# Calculer un pourboire et la part de chacun au restaurant

`tip` calcule un pourboire en pourcentage de l'addition, le total et la part de chaque personne. Par exemple, 20 % de pourboire sur 50 € font 10 €, soit 60 € en tout. L'outil peut arrondir la part de chacun à un montant entier : le pourboire prend alors la différence.

Outil `tip` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `tip` ?

- Régler une addition aux États-Unis ou au Canada, où la taxe s'ajoute souvent au prix affiché.
- Arrondir la part de chacun et voir le pourboire réellement laissé.
- Comparer plusieurs pourcentages avant de payer.

## Comment lancer `tip` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset pourboire de 10 % sur 84 € pour 4 personnes
/toolset 18 % de pourboire sur 100 $ hors taxe, avec 8 % de taxe
```

Ou appelez cet outil directement par son nom :

```text
/toolset tip 50 20
```

## Quels paramètres donner à `tip` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `bill_amount` | nombre | Oui | Le montant de l'addition, hors taxe si vous indiquez `tax_percent`. |
| `tip_percent` | nombre | Oui | Le pourboire, de 0 à 200 : 10 veut dire 10 %. |
| `people` | nombre entier | Non | Le nombre de personnes, de 1 à 200. Par défaut : 1. |
| `tax_percent` | nombre | Non | Une taxe à ajouter à l'addition, de 0 à 100. Ne l'indiquez pas si l'addition comprend déjà la taxe. |
| `tip_on_pre_tax` | `true` ou `false` | Non | `true` pour calculer le pourboire sur le montant hors taxe, `false` sur le montant avec taxe. Seulement avec `tax_percent`. Par défaut : `true`. |
| `round_per_person` | `none`, `up_to_whole`, `nearest_whole` | Non | L'arrondi de chaque part : `none` sans arrondi, `up_to_whole` au montant entier supérieur, `nearest_whole` au montant entier le plus proche. Par défaut : `none`. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `tip`

Vous demandez : « Addition de 84 € pour 4, 10 % de pourboire, arrondis la part de chacun à l'euro supérieur. »

Paramètres envoyés :

```json
{
  "bill_amount": 84,
  "tip_percent": 10,
  "people": 4,
  "round_per_person": "up_to_whole"
}
```

Réponse de l'outil :

```json
{
  "operation": "tip",
  "result": {
    "tip": 12,
    "total": 96,
    "per_person": 24,
    "tip_per_person": 3,
    "actual_tip_percent": 14.3
  },
  "assumptions": [
    "Each share is rounded to a whole amount, and the tip takes the difference."
  ]
}
```

Chacun paie 24 €, pour un total de 96 €. Sans arrondi, la part serait de 23,10 €. Le pourboire passe donc de 8,40 € à 12 €, soit 14,3 % de l'addition.

## À savoir

- La taxe est ajoutée en plus du montant donné. Ne la comptez pas deux fois.
- L'arrondi au plus proche est refusé si les parts ne couvrent plus l'addition.
- Les parts sont égales. Sans arrondi, leur somme peut différer du total de quelques centimes, et l'outil avertit.

## Questions fréquentes

### Faut-il laisser un pourboire en France ?

Ce n'est pas obligatoire. Les prix affichés dans les restaurants comprennent déjà le service et les taxes. Un pourboire reste un geste libre.

### Aux États-Unis, le pourboire se calcule-t-il avant ou après la taxe ?

Les deux usages existent. Sur 100 $ avec 8 % de taxe, 18 % de pourboire font 18 $ avant taxe et 19,44 $ après taxe. L'outil prend le montant avant taxe, sauf si vous demandez l'inverse.

## Outils proches

- [Partager une addition en parts égales entre amis](split-bill-partager-addition-parts-egales.md) : `split_bill`
- [Calculer un pourcentage, une part ou le total d'origine](percentage-calculer-pourcentage-montant-total.md) : `percentage`
- [Calculer la TVA : passer du HT au TTC ou du TTC au HT](vat-calculer-tva-ht-ttc.md) : `vat`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
