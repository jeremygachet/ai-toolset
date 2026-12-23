---
title: "Calculer la TVA : passer du HT au TTC ou du TTC au HT"
description: "Ajoute ou retire la TVA d'un montant : prix HT, TVA et prix TTC arrondis au centime. Exemple : 120 € TTC à 20 % donnent 100 € HT et 20 € de TVA."
lang: fr
---

[English](../../tools/vat-tax-inclusive-exclusive-converter.md)

# Calculer la TVA : passer du HT au TTC ou du TTC au HT

`vat` ajoute la TVA à un montant hors taxes ou la retire d'un montant toutes taxes comprises. La réponse donne toujours les trois valeurs : HT, TVA et TTC. Par exemple, 120 € TTC avec une TVA de 20 % correspondent à 100 € HT et 20 € de TVA. Vous choisissez le taux.

Outil `vat` de [Toolset](../toolset.md), famille [Argent, prêts et épargne](../toolset.md#argent-prêts-et-épargne). Il fonctionne sur votre ordinateur, dans Claude Code.

## Quand utiliser `vat` ?

- Préparer une ligne de devis ou de facture.
- Retrouver le montant HT et la TVA d'un ticket de caisse.
- Vérifier que HT + TVA donne bien le TTC après arrondi.

## Comment lancer `vat` dans Claude Code ?

Décrivez votre besoin, et Claude choisit l'outil :

```text
/toolset 1 250 € HT avec 20 % de TVA, ça fait combien TTC ?
/toolset 59,90 € TTC à 20 %, quel montant HT ?
/toolset retire 5,5 % de TVA de 100 € TTC
```

Ou appelez cet outil directement par son nom :

```text
/toolset vat 1250 20 add
```

## Quels paramètres donner à `vat` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
| `amount` | nombre | Oui | Le montant de départ : HT avec `add`, TTC avec `remove`. |
| `vat_rate_percent` | nombre | Oui | Le taux de TVA, de 0 à 100 : 20 veut dire 20 %, 5.5 veut dire 5,5 %. |
| `mode` | `add`, `remove` | Oui | Le sens du calcul : `add` ajoute la TVA à un montant HT, `remove` la retire d'un montant TTC. |
| `decimals` | nombre entier | Non | Le nombre de décimales des montants, de 0 à 6. Par défaut : 2. |

Vous n'avez pas à écrire ces noms : Claude les remplit à partir de votre phrase. S'il manque une valeur obligatoire, il vous la demande.

## Exemple avec `vat`

Vous demandez : « Combien font 1 250 € HT avec 20 % de TVA ? »

Paramètres envoyés :

```json
{
  "amount": 1250,
  "vat_rate_percent": 20,
  "mode": "add"
}
```

Réponse de l'outil :

```json
{
  "operation": "vat",
  "result": {
    "net": 1250,
    "vat": 250,
    "gross": 1500
  },
  "assumptions": [
    "The given amount is net (HT)."
  ]
}
```

La TVA est de 250 € et le prix TTC est de 1 500 €. `net` est le montant HT et `gross` le montant TTC.

## À savoir

- L'outil ne choisit pas le taux : il dépend du produit, du service et du pays.
- Sur une facture de plusieurs lignes, l'arrondi ligne par ligne et l'arrondi du total peuvent différer d'un centime.
- Un montant qui a plus de 2 décimales est arrondi avant le calcul, et l'outil avertit. Indiquez plus de `decimals` pour l'éviter.

## Questions fréquentes

### Comment calculer le HT à partir du TTC ?

Divisez le TTC par 1,20 pour une TVA à 20 %. 120 € TTC donnent 100 € HT. Enlever 20 % de 120 € donnerait 96 €, ce qui est faux, car la TVA se calcule sur le HT.

### Quels sont les taux de TVA en France métropolitaine ?

Le taux normal est de 20 %. Il existe aussi des taux de 10 %, 5,5 % et 2,1 % pour certains biens et services. Vérifiez sur le site des impôts celui qui s'applique à votre cas.

## Outils proches

- [Calculer un prix après remise, même avec deux remises](discount-calculer-remise-prix-solde.md) : `discount`
- [Calculer un pourcentage, une part ou le total d'origine](percentage-calculer-pourcentage-montant-total.md) : `percentage`
- [Partager une addition en parts égales entre amis](split-bill-partager-addition-parts-egales.md) : `split_bill`

---

Toolset 2.3.0, mis à jour le 21 décembre 2026. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-129-outils)
