---
title: "Calculer un prix après remise, même avec deux remises"
description: "Calcule un prix soldé et l'économie faite, avec une seconde remise sur le prix déjà réduit et une taxe en plus si le prix de départ est hors taxes."
lang: fr
---

[English](../../tools/discount-sale-price-markdown-calculator.md)

# Calculer un prix après remise, même avec deux remises

`discount` calcule le prix après une remise et le montant économisé. Par exemple, un article à 80 € avec 25 % de remise coûte 60 €, soit 20 € d'économie. L'outil accepte une seconde remise, appliquée au prix déjà réduit, et peut ajouter une taxe à un prix hors taxes.

Outil `discount` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `discount` ?

- Vérifier un prix soldé ou l'effet d'un code promo ajouté à une remise.
- Calculer le prix d'une ligne de devis avec une remise commerciale.
- Comparer deux promotions présentées de façon différente.

## Comment lancer `discount` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset 80 € avec 25 % de remise, quel prix ?
/toolset 120 € moins 30 %, puis encore 10 % en caisse
/toolset 100 € HT avec 20 % de remise et 20 % de TVA
```

Ou appelez cet outil directement par son nom :

```text
/toolset discount 80 25
```

## Quels paramètres donner à `discount` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `original_price` | nombre | Oui | Le prix avant remise. |
| `discount_percent` | nombre | Oui | La remise, de 0 à 100 : 25 veut dire 25 %. |
| `extra_discount_percent` | nombre | Non | Une seconde remise, de 0 à 100, appliquée au prix déjà réduit. |
| `tax_percent` | nombre | Non | Une taxe ajoutée après les remises, de 0 à 100. Ne l'indiquez pas si le prix est déjà TTC. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `discount`

Vous demandez : « Un manteau à 120 € est à -30 %, avec 10 % de plus en caisse. Combien je paie ? »

Paramètres envoyés :

```json
{
  "original_price": 120,
  "discount_percent": 30,
  "extra_discount_percent": 10
}
```

Réponse de l'outil :

```json
{
  "operation": "discount",
  "result": {
    "final_price": 75.6,
    "saving": 44.4,
    "price_after_first_discount": 84,
    "total_discount_percent": 37
  },
  "assumptions": [
    "The extra discount applies to the price already reduced."
  ]
}
```

Vous payez 75,60 € et vous économisez 44,40 €. Le prix passe d'abord à 84 €, puis perd encore 10 %. La remise totale est de 37 %.

## À savoir

- La taxe s'ajoute en plus : avec un prix affiché TTC, elle serait comptée deux fois.
- Quand il y a une taxe, l'économie affichée est calculée avant taxe.
- Les remises sont des pourcentages. Pour un bon d'achat en euros, soustrayez-le après le calcul.

## Questions fréquentes

### 30 % puis 10 % de remise font-ils 40 % ?

Non, ils font 37 %. La seconde remise porte sur le prix déjà réduit : 100 € deviennent 70 €, puis 63 €. L'ordre des deux remises ne change pas le résultat, sauf un éventuel arrondi.

### Que donnent 50 % puis 20 % de remise supplémentaire ?

60 % de remise en tout. Un article à 100 € passe à 50 €, puis à 40 €.

## Outils proches

- [Calculer un pourcentage, une part ou le total d'origine](percentage-calculer-pourcentage-montant-total.md) : `percentage`
- [Calculer la TVA : passer du HT au TTC ou du TTC au HT](vat-calculer-tva-ht-ttc.md) : `vat`
- [Comparer des prix au kilo, au litre ou à l'unité](compare-unit-prices-comparer-prix-kilo-litre.md) : `compare_unit_prices`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
